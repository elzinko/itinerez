-- Note libre du chauffeur sur un passage (bouton « Note » de la fiche client), gardée dans tournees.saisies sous la clé _note.
-- Script rejouable sans risque.
create or replace function public.chauffeur_donnees(p_jeton text, p_tournee uuid, p_fiche uuid, p_donnees jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; t tournees; f fiches; ok jsonb;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into t from tournees where id = p_tournee and chauffeur_id = c.id for update;
  if not found or not tournee_visible(t) or not (p_fiche = any(t.arrets)) then raise exception 'Arrêt inconnu'; end if;
  select * into f from fiches where id = p_fiche;
  if jsonb_typeof(p_donnees) <> 'object' or length(p_donnees::text) > 20000 then raise exception 'Données illisibles'; end if;
  select coalesce(jsonb_object_agg(k.key, k.value), '{}'::jsonb) into ok
    from jsonb_each(p_donnees) k
   where (k.key = '_note' and jsonb_typeof(k.value) in ('string','null') and length(k.value::text) <= 1000)
      or k.key in (select ch->>'id' from types_intervention y, jsonb_array_elements(y.champs) ch
                    where y.id = coalesce(f.type_id, t.type_id)
                      and (ch->>'qui' = 'remplit' or (ch->>'type' = 'materiel' and ch->>'qui' = 'voit')));
  update tournees set saisies = jsonb_set(saisies, array[p_fiche::text], jsonb_strip_nulls(coalesce(saisies->p_fiche::text, '{}'::jsonb) || ok))
   where id = t.id;
  return (select saisies->p_fiche::text from tournees where id = t.id);
end $$;
grant execute on function public.chauffeur_donnees(text, uuid, uuid, jsonb) to anon, authenticated;
