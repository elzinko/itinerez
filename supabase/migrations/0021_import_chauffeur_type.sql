-- Tournée créée par le chauffeur : les fiches gardent le type choisi et les champs lus sur les bons
-- (matériel à livrer ou reprendre…). Seuls les champs du type que l'équipe ne remplit pas sur place sont acceptés.
-- Même signature qu'en 0016. Script rejouable sans risque.
create or replace function public.chauffeur_creer_tournee(p_jeton text, p_fiches jsonb, p_trace jsonb default '[]', p_depart text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare c chauffeurs; e entreprises; x jsonb; fid uuid; ids uuid[] := '{}'; t uuid; v_tel text; k uuid; ty uuid; ty1 uuid; dn jsonb;
begin
  c := chauffeur_par_jeton(p_jeton);
  if c.id is null then raise exception 'Session expirée' using errcode = '28000'; end if;
  select * into e from entreprises where id = c.entreprise_id;
  if not e.chauffeur_import or not acces_actif(e.id) then raise exception 'La création de tournée par le chauffeur n''est pas ouverte.'; end if;
  if jsonb_typeof(p_fiches) <> 'array' or jsonb_array_length(p_fiches) = 0 then raise exception 'Aucune fiche lue.'; end if;
  if jsonb_array_length(p_fiches) > 80 then raise exception '80 fiches au plus par tournée.'; end if;
  for x in select * from jsonb_array_elements(p_fiches) loop
    v_tel := left(trim(coalesce(x ->> 'tel', '')), 40);
    -- Type de l'entreprise seulement ; champs du type hors « remplit », 20 000 caractères au plus.
    select y.id into ty from types_intervention y
     where y.entreprise_id = e.id and y.id::text = coalesce(x ->> 'type_id', '');
    dn := '{}'::jsonb;
    if ty is not null and jsonb_typeof(x -> 'donnees') = 'object' and length((x -> 'donnees')::text) <= 20000 then
      select coalesce(jsonb_object_agg(d.key, d.value), '{}'::jsonb) into dn
        from jsonb_each(x -> 'donnees') d
       where d.key in (select ch ->> 'id' from types_intervention y, jsonb_array_elements(y.champs) ch
                        where y.id = ty and coalesce(ch ->> 'qui', '') <> 'remplit');
    end if;
    ty1 := coalesce(ty1, ty);
    fid := null;
    if regexp_replace(v_tel, '\D', '', 'g') <> '' then
      select id into fid from fiches where entreprise_id = e.id
        and regexp_replace(v_tel, '\D', '', 'g') = regexp_replace(fiches.tel, '\D', '', 'g') order by cree desc limit 1;
    end if;
    if fid is null then
      insert into fiches (entreprise_id, nom, prenom, tel, email, adr, cp, ville, infos, lat, lon, type_id, donnees)
      values (e.id, left(coalesce(x ->> 'nom', ''), 120), left(coalesce(x ->> 'prenom', ''), 120), v_tel, left(coalesce(x ->> 'email', ''), 200),
              left(coalesce(x ->> 'adr', ''), 300), left(coalesce(x ->> 'cp', ''), 10), left(coalesce(x ->> 'ville', ''), 120), left(coalesce(x ->> 'infos', ''), 2000),
              case when jsonb_typeof(x -> 'lat') = 'number' then (x ->> 'lat')::double precision end,
              case when jsonb_typeof(x -> 'lon') = 'number' then (x ->> 'lon')::double precision end,
              ty, dn)
      returning id into fid;
    elsif ty is not null then
      -- Fiche connue : le matériel de ce bon remplace celui du précédent.
      update fiches set type_id = coalesce(type_id, ty),
             donnees = (coalesce(donnees, '{}'::jsonb) - (select coalesce(array_agg(ch ->> 'id'), '{}') from types_intervention y, jsonb_array_elements(y.champs) ch
                                                            where y.id = ty and ch ->> 'type' = 'materiel')) || dn
       where id = fid;
    end if;
    if not fid = any(ids) then ids := ids || fid; end if;
  end loop;
  select camion_id into k from tournees where chauffeur_id = c.id and camion_id is not null order by date desc nulls last, cree_le desc limit 1;
  insert into tournees (entreprise_id, date, chauffeur_id, camion_id, arrets, envoyee, trace, depart, type_id)
  values (e.id, current_date, c.id, k, ids, true, case when jsonb_typeof(p_trace) = 'array' then p_trace else '[]' end,
          case when p_depart ~ '^[0-2][0-9]:[0-5][0-9]$' then p_depart else '' end, ty1)
  returning id into t;
  return t;
end $$;
