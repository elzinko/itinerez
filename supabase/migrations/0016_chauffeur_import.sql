-- Phase de test : le chauffeur crée lui-même sa tournée du jour à partir de ses fiches papier
-- (photos ou PDF lus sur son téléphone). Réglable par le bureau (Compte), fermé par défaut :
-- en fonctionnement normal, c'est le bureau qui prépare les tournées.
-- Script rejouable sans risque.

alter table public.entreprises add column if not exists chauffeur_import boolean not null default false;
grant update (chauffeur_import) on public.entreprises to authenticated;

-- Réglages utiles à l'appli chauffeur.
create or replace function public.chauffeur_reglages(p_jeton text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c chauffeurs;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  return (select jsonb_build_object('import', e.chauffeur_import and acces_actif(e.id)) from entreprises e where e.id = c.entreprise_id);
end $$;

-- Crée la tournée du jour du chauffeur. p_fiches : fiches lues, dans l'ordre de passage calculé sur le téléphone
-- [{ nom, prenom, tel, email, adr, cp, ville, infos, lat, lon }]. Une fiche connue (même téléphone) est réutilisée.
-- Véhicule : le dernier utilisé par ce chauffeur. Renvoie l'identifiant de la tournée.
create or replace function public.chauffeur_creer_tournee(p_jeton text, p_fiches jsonb, p_trace jsonb default '[]', p_depart text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; e entreprises; x jsonb; fid uuid; ids uuid[] := '{}'; t uuid; v_tel text; k uuid;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into e from entreprises where id = c.entreprise_id;
  if not e.chauffeur_import or not acces_actif(e.id) then raise exception 'La création de tournée par le chauffeur n''est pas ouverte.'; end if;
  if jsonb_typeof(p_fiches) <> 'array' or jsonb_array_length(p_fiches) = 0 then raise exception 'Aucune fiche lue.'; end if;
  if jsonb_array_length(p_fiches) > 80 then raise exception '80 fiches au plus par tournée.'; end if;
  for x in select * from jsonb_array_elements(p_fiches) loop
    v_tel := left(trim(coalesce(x ->> 'tel', '')), 40);
    fid := null;
    if regexp_replace(v_tel, '\D', '', 'g') <> '' then
      select id into fid from fiches where entreprise_id = e.id
        and regexp_replace(v_tel, '\D', '', 'g') = regexp_replace(fiches.tel, '\D', '', 'g') order by cree desc limit 1;
    end if;
    if fid is null then
      insert into fiches (entreprise_id, nom, prenom, tel, email, adr, cp, ville, infos, lat, lon)
      values (e.id, left(coalesce(x ->> 'nom', ''), 120), left(coalesce(x ->> 'prenom', ''), 120), v_tel, left(coalesce(x ->> 'email', ''), 200),
              left(coalesce(x ->> 'adr', ''), 300), left(coalesce(x ->> 'cp', ''), 10), left(coalesce(x ->> 'ville', ''), 120), left(coalesce(x ->> 'infos', ''), 2000),
              case when jsonb_typeof(x -> 'lat') = 'number' then (x ->> 'lat')::double precision end,
              case when jsonb_typeof(x -> 'lon') = 'number' then (x ->> 'lon')::double precision end)
      returning id into fid;
    end if;
    if not fid = any(ids) then ids := ids || fid; end if;
  end loop;
  select camion_id into k from tournees where chauffeur_id = c.id and camion_id is not null order by date desc nulls last, cree_le desc limit 1;
  insert into tournees (entreprise_id, date, chauffeur_id, camion_id, arrets, envoyee, trace, depart)
  values (e.id, current_date, c.id, k, ids, true, case when jsonb_typeof(p_trace) = 'array' then p_trace else '[]' end,
          case when p_depart ~ '^[0-2][0-9]:[0-5][0-9]$' then p_depart else '' end)
  returning id into t;
  return t;
end $$;

revoke all on function public.chauffeur_reglages(text), public.chauffeur_creer_tournee(text, jsonb, jsonb, text) from public;
grant execute on function public.chauffeur_reglages(text), public.chauffeur_creer_tournee(text, jsonb, jsonb, text) to anon, authenticated;
