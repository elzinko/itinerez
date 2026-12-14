-- Signalements de bugs envoyés depuis les versions de test (dev, recette, aperçus de branche).
-- Écrits seulement par la fonction Edge « signalement » (clé service) : aucune règle d'accès publique.
create table if not exists public.signalements (
  id uuid primary key default gen_random_uuid(),
  cree_le timestamptz not null default now(),
  description text not null check (length(description) between 3 and 5000),
  page text,
  origine text,
  version jsonb not null default '{}'::jsonb,   -- commit, branche, environnement, déploiement
  contexte jsonb not null default '{}'::jsonb,  -- navigateur, écran, erreurs récentes, appli
  auteur text,                                  -- e-mail du bureau ou nom du chauffeur, si connu
  capture text,                                 -- chemin dans le stockage « signalements »
  issue_url text
);
alter table public.signalements enable row level security;

insert into storage.buckets (id, name, public)
values ('signalements', 'signalements', false)
on conflict (id) do nothing;

-- Purge après 6 mois, comme le reste des données techniques.
create or replace function public.purger_signalements() returns void
language sql security definer set search_path = public as $$
  delete from public.signalements where cree_le < now() - interval '6 months';
$$;
