-- Deuxième photo par arrêt : le document remis ou signé sur place (chèque, attestation, bon signé),
-- rangée dans preuves sous « <arrêt>#doc ». Script rejouable sans risque.
create or replace function public.chauffeur_preuve(p_jeton text, p_tournee uuid, p_arret text, p_image text, p_prise timestamptz default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; t tournees; le timestamptz; base text := regexp_replace(coalesce(p_arret, ''), '#doc$', '');
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into t from tournees where id = p_tournee and chauffeur_id = c.id;
  if not found or not tournee_visible(t) then raise exception 'Tournée introuvable'; end if;
  if not arret_connu(t, base) then raise exception 'Arrêt inconnu'; end if;
  if p_image is null or p_image not like 'data:image/jpeg;base64,%' or length(p_image) >= 900000 then
    raise exception 'Photo trop lourde ou illisible';
  end if;
  -- Heure de la prise de vue (photo envoyée plus tard si le téléphone était hors réseau), jamais dans le futur.
  le := least(coalesce(p_prise, now()), now());
  insert into preuves (entreprise_id, tournee_id, arret, image, prise_le) values (t.entreprise_id, t.id, p_arret, p_image, le)
  on conflict (tournee_id, arret) do update set image = excluded.image, prise_le = excluded.prise_le;
  return le;
end $$;
grant execute on function public.chauffeur_preuve(text, uuid, text, text, timestamptz) to anon, authenticated;
