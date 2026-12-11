-- Demandes en ligne et mails aux clients.
--   * Chaque entreprise peut ouvrir un formulaire public (lien secret, sans compte client) où ses
--     clients demandent une intervention. Seuls les types marqués « en ligne » y sont proposés,
--     avec les champs du type marqués « demande » (demandés au client).
--   * Le client reçoit un lien de suivi (demande reçue, acceptée, passage prévu, faite).
--   * Les mails partent d'une file (table courriels) vidée par la fonction Edge « courriels ».
--     Sans service d'envoi configuré, ils restent en attente et restent lisibles par le bureau.
-- Script rejouable sans risque.

-- ---------------------------------------------------------------- réglages de l'entreprise
alter table public.entreprises add column if not exists demandes_lien text unique;           -- null : formulaire fermé
alter table public.entreprises add column if not exists demandes_texte text not null default '' check (length(demandes_texte) <= 1500);
alter table public.entreprises add column if not exists contact_email text not null default '' check (length(contact_email) <= 200);
alter table public.entreprises add column if not exists contact_tel text not null default '' check (length(contact_tel) <= 40);
-- Créneau annoncé au client autour de l'heure d'arrivée prévue (minutes avant / après).
alter table public.entreprises add column if not exists creneau_avant int not null default 30 check (creneau_avant between 0 and 480);
alter table public.entreprises add column if not exists creneau_apres int not null default 60 check (creneau_apres between 0 and 480);
grant update (demandes_texte, contact_email, contact_tel, creneau_avant, creneau_apres) on public.entreprises to authenticated;

alter table public.types_intervention add column if not exists en_ligne boolean not null default false;

-- ---------------------------------------------------------------- demandes
create table if not exists public.demandes (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises on delete cascade,
  type_id uuid references public.types_intervention on delete set null,
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'acceptee', 'refusee', 'faite', 'annulee')),
  nom text not null default '' check (length(nom) <= 120),
  prenom text not null default '' check (length(prenom) <= 120),
  tel text not null default '' check (length(tel) <= 40),
  email text not null default '' check (length(email) <= 200),
  adr text not null default '' check (length(adr) <= 300),
  cp text not null default '' check (length(cp) <= 10),
  ville text not null default '' check (length(ville) <= 120),
  lat double precision, lon double precision,
  details text not null default '' check (length(details) <= 3000),
  souhait text not null default '' check (length(souhait) <= 1000),   -- disponibilités du client
  donnees jsonb not null default '{}',                                  -- champs du type demandés au client
  motif text not null default '' check (length(motif) <= 1000),         -- motif du refus, montré au client
  fiche_id uuid references public.fiches on delete set null,            -- fiche créée à l'acceptation
  passage_date date, passage_debut int, passage_fin int,                -- créneau annoncé (minutes depuis minuit)
  suivi text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  consentement timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists demandes_ent on public.demandes (entreprise_id, cree_le desc);
create index if not exists demandes_fiche on public.demandes (fiche_id);
alter table public.demandes enable row level security;
drop policy if exists lire on public.demandes;
drop policy if exists modifier on public.demandes;
drop policy if exists supprimer on public.demandes;
create policy lire on public.demandes for select to authenticated using (est_membre(entreprise_id));
create policy modifier on public.demandes for update to authenticated using (est_membre(entreprise_id)) with check (est_membre(entreprise_id) and acces_actif(entreprise_id));
create policy supprimer on public.demandes for delete to authenticated using (est_membre(entreprise_id));
grant select, delete on public.demandes to authenticated;
grant update (statut, motif, fiche_id, type_id, nom, prenom, tel, email, adr, cp, ville, lat, lon, details, souhait, donnees) on public.demandes to authenticated;
drop trigger if exists maj_le on public.demandes;
create trigger maj_le before update on public.demandes for each row execute function public.maj_le();

-- ---------------------------------------------------------------- file des mails
create table if not exists public.courriels (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises on delete cascade,
  demande_id uuid references public.demandes on delete cascade,
  motif text not null check (motif in ('confirmation', 'passage', 'fait', 'refus')),
  cle text not null default '',                 -- évite d'envoyer deux fois le même mail (ex. même créneau)
  a text not null,
  sujet text not null,
  texte text not null,                          -- {{lien}} : remplacé par le lien de suivi à l'envoi
  statut text not null default 'attente' check (statut in ('attente', 'envoye', 'erreur')),
  essais int not null default 0,
  erreur text not null default '',
  cree_le timestamptz not null default now(),
  envoye_le timestamptz,
  unique (demande_id, motif, cle)
);
create index if not exists courriels_attente on public.courriels (statut, cree_le) where statut = 'attente';
create index if not exists courriels_ent on public.courriels (entreprise_id, cree_le desc);
alter table public.courriels enable row level security;
drop policy if exists lire on public.courriels;
create policy lire on public.courriels for select to authenticated using (est_membre(entreprise_id));
grant select on public.courriels to authenticated;

-- ---------------------------------------------------------------- textes des mails
create or replace function public.date_fr(d date) returns text
language sql immutable set search_path = public as $$
  select (array['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'])[extract(dow from d)::int + 1]
    || ' ' || extract(day from d)::int || case when extract(day from d) = 1 then 'er' else '' end || ' '
    || (array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'])[extract(month from d)::int]
$$;
create or replace function public.heure_fr(m int) returns text
language sql immutable set search_path = public as $$
  select (m / 60) || ' h' || case when m % 60 = 0 then '' else ' ' || lpad((m % 60)::text, 2, '0') end
$$;

-- Met un mail en file pour une demande (sans adresse mail : rien). cle : un même mail n'est mis qu'une fois.
create or replace function public.courriel_demande(d public.demandes, p_motif text, p_cle text default '') returns void
language plpgsql security definer set search_path = public as $$
declare e entreprises; ty text; bonjour text; sig text; sujet text; corps text; lieu text;
begin
  if coalesce(trim(d.email), '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return; end if;
  select * into e from entreprises where id = d.entreprise_id;
  select nom into ty from types_intervention where id = d.type_id;
  bonjour := 'Bonjour' || coalesce(nullif(' ' || trim(concat_ws(' ', nullif(trim(d.prenom), ''), nullif(trim(d.nom), ''))), ' '), '') || ',';
  lieu := trim(concat_ws(', ', nullif(trim(d.adr), ''), nullif(trim(concat_ws(' ', nullif(d.cp, ''), nullif(d.ville, ''))), '')));
  sig := e.nom || case when e.contact_tel <> '' then E'\n' || e.contact_tel else '' end
               || case when e.contact_email <> '' then E'\n' || e.contact_email else '' end;
  if p_motif = 'confirmation' then
    sujet := 'Votre demande à ' || e.nom || ' est bien reçue';
    corps := bonjour || E'\n\n' || e.nom || ' a bien reçu votre demande' || coalesce(' (' || ty || ')', '')
      || case when lieu <> '' then ' pour le ' || lieu else '' end || E'.\n'
      || E'Nous vous écrirons dès que le jour de passage sera fixé.\n\n'
      || E'Suivre ou annuler votre demande :\n{{lien}}\n\n' || sig;
  elsif p_motif = 'passage' then
    sujet := 'Passage prévu le ' || date_fr(d.passage_date) || ' entre ' || heure_fr(d.passage_debut) || ' et ' || heure_fr(d.passage_fin);
    corps := bonjour || E'\n\n' || 'Notre équipe passera le ' || date_fr(d.passage_date) || ' entre ' || heure_fr(d.passage_debut)
      || ' et ' || heure_fr(d.passage_fin) || case when lieu <> '' then ', au ' || lieu else '' end || E'.\n'
      || E'L''horaire peut varier selon la circulation. En cas d''empêchement, merci de nous prévenir au plus tôt.\n\n'
      || E'Suivre votre demande :\n{{lien}}\n\n' || sig;
  elsif p_motif = 'fait' then
    sujet := 'Intervention effectuée';
    corps := bonjour || E'\n\n' || 'Notre équipe est passée aujourd''hui' || case when lieu <> '' then ' au ' || lieu else '' end
      || E'. Merci de votre confiance.\n\n' || sig;
  elsif p_motif = 'refus' then
    sujet := 'Votre demande à ' || e.nom;
    corps := bonjour || E'\n\n' || 'Nous ne pouvons malheureusement pas donner suite à votre demande'
      || coalesce(' (' || ty || ')', '') || E'.\n' || case when trim(d.motif) <> '' then trim(d.motif) || E'\n' else '' end
      || E'\n' || sig;
  else
    return;
  end if;
  insert into courriels (entreprise_id, demande_id, motif, cle, a, sujet, texte)
    values (d.entreprise_id, d.id, p_motif, coalesce(p_cle, ''), trim(d.email), sujet, corps)
    on conflict (demande_id, motif, cle) do nothing;
end $$;

create or replace function public.demande_changee() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform courriel_demande(new, 'confirmation');
  elsif new.statut = 'refusee' and old.statut is distinct from 'refusee' then
    perform courriel_demande(new, 'refus', to_char(now(), 'YYYYMMDDHH24MISS'));
  end if;
  return new;
end $$;
drop trigger if exists demande_changee on public.demandes;
create trigger demande_changee after insert or update of statut on public.demandes for each row execute function public.demande_changee();

-- Étape marquée « fait » par le chauffeur : la demande liée à la fiche passe à « faite », le client est prévenu.
create or replace function public.tournee_demandes_faites() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; d demandes;
begin
  for k in select key from jsonb_each_text(new.statuts) where value = 'ok'
           and coalesce(old.statuts ->> key, '') <> 'ok' and key ~ '^[0-9a-f-]{36}$' loop
    for d in update demandes set statut = 'faite' where entreprise_id = new.entreprise_id and fiche_id = k::uuid and statut = 'acceptee' returning * loop
      perform courriel_demande(d, 'fait');
    end loop;
  end loop;
  return new;
end $$;
drop trigger if exists tournee_demandes_faites on public.tournees;
create trigger tournee_demandes_faites after update of statuts on public.tournees for each row execute function public.tournee_demandes_faites();

-- ---------------------------------------------------------------- bureau
-- Ouvre (ou change) le lien du formulaire public ; p_ouvrir = false le ferme.
create or replace function public.demandes_ouvrir(p_entreprise uuid, p_ouvrir boolean default true) returns text
language plpgsql security definer set search_path = public as $$
declare l text;
begin
  if not est_membre(p_entreprise) then raise exception 'Accès refusé'; end if;
  l := case when p_ouvrir then lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) end;
  update entreprises set demandes_lien = l where id = p_entreprise;
  return l;
end $$;

-- Tournée envoyée au chauffeur : annonce le créneau de passage aux clients venus d'une demande.
-- p_heures : { "<fiche>": <minute d'arrivée prévue depuis minuit> } (calculées par l'appli comme à l'écran).
create or replace function public.prevenir_passages(p_tournee uuid, p_heures jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare t tournees; e entreprises; d demandes; n int := 0; arr int; deb int; fin int;
begin
  select * into t from tournees where id = p_tournee;
  if not found or not est_membre(t.entreprise_id) then raise exception 'Accès refusé'; end if;
  if t.date is null or not t.envoyee or t.modele <> '' then return 0; end if;
  select * into e from entreprises where id = t.entreprise_id;
  for d in select * from demandes where entreprise_id = t.entreprise_id and statut = 'acceptee' and fiche_id = any(t.arrets) loop
    arr := nullif(p_heures ->> d.fiche_id::text, '')::int;
    if arr is null then continue; end if;
    deb := greatest(0, ((arr - e.creneau_avant) / 30) * 30);
    fin := least(24 * 60 - 1, ((arr + e.creneau_apres + 29) / 30) * 30);
    update demandes set passage_date = t.date, passage_debut = deb, passage_fin = fin where id = d.id returning * into d;
    perform courriel_demande(d, 'passage', t.date::text || '-' || deb || '-' || fin);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- formulaire public (sans compte)
create or replace function public.demande_formulaire(p_lien text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'entreprise', e.nom, 'texte', e.demandes_texte, 'tel', e.contact_tel, 'email', e.contact_email,
    'types', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'nom', y.nom, 'descr', y.descr, 'couleur', y.couleur,
        'champs', coalesce((select jsonb_agg(c) from jsonb_array_elements(y.champs) c
                             where (c ->> 'demande')::boolean is true and coalesce(c ->> 'qui', 'bureau') <> 'remplit'), '[]'::jsonb))
        order by y.ordre, y.nom)
      from types_intervention y where y.entreprise_id = e.id and y.en_ligne and not y.archive), '[]'::jsonb))
  from entreprises e where e.demandes_lien = lower(trim(p_lien)) and p_lien <> '' and acces_actif(e.id)
$$;

-- Enregistre une demande. Renvoie le code de suivi. Limites anti-abus : 40 demandes par heure et par entreprise,
-- 3 par quart d'heure pour une même adresse mail ou un même téléphone.
create or replace function public.demande_envoyer(p_lien text, p_d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare e entreprises; y types_intervention; d demandes; don jsonb := '{}'; c jsonb; v text;
  t text := left(trim(coalesce(p_d ->> 'tel', '')), 40); m text := lower(left(trim(coalesce(p_d ->> 'email', '')), 200));
begin
  select * into e from entreprises where demandes_lien = lower(trim(p_lien)) and p_lien <> '';
  if not found or not acces_actif(e.id) then raise exception 'Ce formulaire n''est plus ouvert.'; end if;
  if coalesce((p_d ->> 'consentement')::boolean, false) is not true then raise exception 'Merci d''accepter l''utilisation de vos données pour traiter la demande.'; end if;
  if trim(coalesce(p_d ->> 'nom', '')) = '' then raise exception 'Indiquez votre nom.'; end if;
  if trim(coalesce(p_d ->> 'adr', '')) = '' and trim(coalesce(p_d ->> 'ville', '')) = '' then raise exception 'Indiquez l''adresse d''intervention.'; end if;
  if t = '' and m = '' then raise exception 'Indiquez un téléphone ou une adresse mail pour vous joindre.'; end if;
  if m <> '' and m !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse mail invalide.'; end if;
  if (select count(*) from demandes where entreprise_id = e.id and cree_le > now() - interval '1 hour') >= 40
     or (select count(*) from demandes where entreprise_id = e.id and cree_le > now() - interval '15 minutes'
          and ((m <> '' and lower(email) = m) or (t <> '' and tel = t))) >= 3 then
    raise exception 'Trop de demandes envoyées. Réessayez un peu plus tard.';
  end if;
  if nullif(p_d ->> 'type_id', '') is not null then
    select * into y from types_intervention where id = (p_d ->> 'type_id')::uuid and entreprise_id = e.id and en_ligne and not archive;
    if not found then raise exception 'Type de demande inconnu.'; end if;
    -- Seuls les champs demandés au client sont gardés.
    for c in select * from jsonb_array_elements(y.champs) loop
      if (c ->> 'demande')::boolean is true and coalesce(c ->> 'qui', 'bureau') <> 'remplit' and c ? 'id' and (p_d -> 'donnees') ? (c ->> 'id') then
        v := left(coalesce(p_d -> 'donnees' ->> (c ->> 'id'), ''), 1000);
        don := don || jsonb_build_object(c ->> 'id', case when jsonb_typeof(p_d -> 'donnees' -> (c ->> 'id')) in ('number', 'boolean', 'array')
                                                         then p_d -> 'donnees' -> (c ->> 'id') else to_jsonb(v) end);
      end if;
    end loop;
  end if;
  insert into demandes (entreprise_id, type_id, nom, prenom, tel, email, adr, cp, ville, lat, lon, details, souhait, donnees, consentement)
  values (e.id, y.id, left(trim(p_d ->> 'nom'), 120), left(trim(coalesce(p_d ->> 'prenom', '')), 120), t, m,
          left(trim(coalesce(p_d ->> 'adr', '')), 300), left(trim(coalesce(p_d ->> 'cp', '')), 10), left(trim(coalesce(p_d ->> 'ville', '')), 120),
          case when (p_d ->> 'lat') ~ '^-?[0-9.]+$' then (p_d ->> 'lat')::double precision end,
          case when (p_d ->> 'lon') ~ '^-?[0-9.]+$' then (p_d ->> 'lon')::double precision end,
          left(trim(coalesce(p_d ->> 'details', '')), 3000), left(trim(coalesce(p_d ->> 'souhait', '')), 1000), don, now())
  returning * into d;
  return d.suivi;
end $$;

-- Suivi par le client (lien reçu par mail).
create or replace function public.demande_suivi(p_suivi text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('statut', d.statut, 'type', y.nom, 'cree_le', d.cree_le, 'adr', d.adr, 'ville', d.ville,
    'passage_date', d.passage_date, 'passage_debut', d.passage_debut, 'passage_fin', d.passage_fin,
    'motif', case when d.statut = 'refusee' then d.motif else '' end,
    'entreprise', e.nom, 'tel', e.contact_tel, 'email', e.contact_email)
  from demandes d join entreprises e on e.id = d.entreprise_id left join types_intervention y on y.id = d.type_id
  where d.suivi = p_suivi and length(p_suivi) >= 32
$$;

-- Annulation par le client, tant que l'intervention n'est pas faite.
create or replace function public.demande_annuler(p_suivi text) returns text
language plpgsql security definer set search_path = public as $$
declare d demandes;
begin
  update demandes set statut = 'annulee' where suivi = p_suivi and length(p_suivi) >= 32 and statut in ('nouvelle', 'acceptee') returning * into d;
  if not found then raise exception 'Cette demande ne peut plus être annulée.'; end if;
  return d.statut;
end $$;

-- ---------------------------------------------------------------- conservation (RGPD)
-- Demandes closes depuis 12 mois et mails de plus de 6 mois : effacés chaque nuit.
create or replace function public.purger_demandes() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_d int; n_c int;
begin
  with x as (delete from demandes where statut in ('refusee', 'faite', 'annulee') and maj_le < now() - interval '12 months' returning 1) select count(*) into n_d from x;
  with x as (delete from courriels where cree_le < now() - interval '6 months' returning 1) select count(*) into n_c from x;
  return jsonb_build_object('demandes', n_d, 'courriels', n_c);
end $$;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'purger-demandes';
  perform cron.schedule('purger-demandes', '27 3 * * *', 'select public.purger_demandes()');
exception when others then raise notice 'pg_cron indisponible : purge des demandes à lancer à la main (%).', sqlerrm;
end $$;

-- ---------------------------------------------------------------- droits
revoke all on function public.courriel_demande(public.demandes, text, text), public.demande_changee(), public.tournee_demandes_faites(),
  public.purger_demandes() from public, anon, authenticated;
revoke all on function public.demandes_ouvrir(uuid, boolean), public.prevenir_passages(uuid, jsonb) from public, anon;
grant execute on function public.demandes_ouvrir(uuid, boolean), public.prevenir_passages(uuid, jsonb) to authenticated;
revoke all on function public.demande_formulaire(text), public.demande_envoyer(text, jsonb), public.demande_suivi(text), public.demande_annuler(text) from public;
grant execute on function public.demande_formulaire(text), public.demande_envoyer(text, jsonb), public.demande_suivi(text), public.demande_annuler(text) to anon, authenticated;
revoke all on public.demandes, public.courriels from anon;
