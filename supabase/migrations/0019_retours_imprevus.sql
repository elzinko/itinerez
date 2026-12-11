-- Retours au dépôt imprévus en cours de tournée (matériel oublié, erreur sur un bon…), notés par le chauffeur.
-- Script rejouable sans risque.

-- [{ le, fin, motif, apres }] : heure du départ vers le dépôt, heure où l'on repart, pourquoi, dernier arrêt fait.
alter table public.tournees add column if not exists retours jsonb not null default '[]';

create or replace function public.chauffeur_retours(p_jeton text, p_tournee uuid, p_retours jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; t tournees;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into t from tournees where id = p_tournee and chauffeur_id = c.id for update;
  if not found or not tournee_visible(t) then raise exception 'Tournée introuvable'; end if;
  if jsonb_typeof(coalesce(p_retours, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_retours, '[]'::jsonb)) > 20
     or length(p_retours::text) > 10000 then raise exception 'Données illisibles'; end if;
  update tournees set retours = coalesce(p_retours, '[]'::jsonb) where id = t.id;
  return (select retours from tournees where id = t.id);
end $$;

-- Les tournées du chauffeur : en plus, les retours imprévus.
create or replace function public.chauffeur_tournees(p_jeton text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c chauffeurs;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  return jsonb_build_object(
    'chauffeur', jsonb_build_object('id', c.id, 'nom', c.nom),
    'entreprise', (select jsonb_build_object('nom', e.nom, 'depot', jsonb_build_object('adr', e.depot_adresse, 'lat', e.depot_lat, 'lon', e.depot_lon)) from entreprises e where e.id = c.entreprise_id),
    'types', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'nom', y.nom, 'couleur', y.couleur, 'duree', y.duree, 'archive', y.archive,
               'champs', (select coalesce(jsonb_agg(ch), '[]'::jsonb) from jsonb_array_elements(y.champs) ch where ch->>'qui' in ('voit', 'remplit'))))
             from types_intervention y where y.entreprise_id = c.entreprise_id), '[]'::jsonb),
    'tournees', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'date', t.date, 'envoyee', true, 'statuts', t.statuts, 'etape', t.etape, 'trace', t.trace,
        'depart', t.depart, 'type', t.type_id, 'parti_le', t.parti_le, 'rentre_le', t.rentre_le, 'km_depart', t.km_depart, 'km_retour', t.km_retour, 'motifs', t.motifs, 'remarque', t.remarque, 'saisies', t.saisies,
        'chargement', t.chargement, 'retours', t.retours,
        'preuves', coalesce((select jsonb_object_agg(p.arret, p.prise_le) from preuves p where p.tournee_id = t.id), '{}'::jsonb),
        'camion', (select jsonb_build_object('nom', k.nom, 'descr', k.descr,
                     'compteur', (select coalesce(x.km_retour, x.km_depart) from tournees x
                                   where x.camion_id = k.id and coalesce(x.km_retour, x.km_depart) is not null
                                   order by coalesce(x.rentre_le, x.parti_le) desc nulls last limit 1)) from camions k where k.id = t.camion_id),
        'equipiers', (select coalesce(jsonb_agg(q.nom order by array_position(t.equipiers, q.id)), '[]') from equipiers q where q.id = any(t.equipiers)),
        'dech', (select jsonb_build_object('id', d.id, 'nom', d.nom, 'adr', d.adr, 'cp', d.cp, 'ville', d.ville, 'tel', d.tel,
                   'horaires', d.horaires, 'infos', d.infos, 'lat', d.lat, 'lon', d.lon) from dechetteries d where d.id = t.dechetterie_id),
        'arrets', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'nom', f.nom, 'prenom', f.prenom, 'tel', f.tel,
                     'adr', f.adr, 'cp', f.cp, 'ville', f.ville, 'infos', f.infos, 'lat', f.lat, 'lon', f.lon, 'type_id', f.type_id,
                     'donnees', champs_chauffeur(f, array['voit'])) order by a.n), '[]')
                   from unnest(t.arrets) with ordinality a(id, n) join fiches f on f.id = a.id)
      ) order by t.date)
      from tournees t
      where t.chauffeur_id = c.id and tournee_visible(t) and t.date >= current_date - 30), '[]'::jsonb));
end $$;

revoke all on function public.chauffeur_retours(text, uuid, jsonb) from public;
grant execute on function public.chauffeur_retours(text, uuid, jsonb), public.chauffeur_tournees(text) to anon, authenticated;
