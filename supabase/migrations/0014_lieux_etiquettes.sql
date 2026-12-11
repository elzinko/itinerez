-- Lieux étiquetés : les déchetteries deviennent des lieux (déchetterie, point de livraison, fournisseur…)
-- avec des étiquettes libres pour filtrer la liste. Les lieux existants sont étiquetés « Déchetterie ».
alter table public.dechetteries add column if not exists tags text[] not null default '{}';
update public.dechetteries set tags = array['Déchetterie'] where tags = '{}';
