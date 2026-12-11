-- « Pas fait » et « Pas allé » : la raison est gardée dans les deux cas (avant : seulement « Pas allé »).
-- Par type d'intervention, la raison peut exiger une photo (réglé dans l'admin, onglet Types).
alter table public.types_intervention add column if not exists motif_photo boolean not null default false;

create or replace function public.chauffeur_marquer(p_jeton text, p_tournee uuid, p_arret text, p_valeur text, p_etape int default null, p_motif text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; t tournees;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into t from tournees where id = p_tournee and chauffeur_id = c.id for update;
  if not found or not tournee_visible(t) then raise exception 'Tournée introuvable'; end if;
  if p_arret is not null then
    if not arret_connu(t, p_arret) then raise exception 'Arrêt inconnu'; end if;
    if p_valeur in ('ok', 'ko', 'saute') then
      update tournees set statuts = statuts || jsonb_build_object(p_arret, p_valeur) where id = t.id;
    else
      update tournees set statuts = statuts - p_arret where id = t.id;
    end if;
    if p_valeur in ('ko', 'saute') and nullif(trim(p_motif), '') is not null then
      update tournees set motifs = motifs || jsonb_build_object(p_arret, left(trim(p_motif), 300)) where id = t.id;
    else
      update tournees set motifs = motifs - p_arret where id = t.id;
    end if;
  end if;
  if p_etape is not null then update tournees set etape = greatest(0, p_etape) where id = t.id; end if;
  return (select statuts from tournees where id = t.id);
end $$;

-- Réglages lus par l'appli chauffeur : en plus, les types dont la raison d'un « pas fait » se prouve par une photo.
create or replace function public.chauffeur_reglages(p_jeton text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c chauffeurs;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  return (select jsonb_build_object('import', e.chauffeur_import and acces_actif(e.id),
    'motif_photo', coalesce((select jsonb_agg(y.id) from types_intervention y where y.entreprise_id = e.id and y.motif_photo), '[]'::jsonb))
    from entreprises e where e.id = c.entreprise_id);
end $$;
