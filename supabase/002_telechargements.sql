-- ===== Lumière.AI — téléchargements des kits =====
-- À coller une seule fois dans Supabase → SQL Editor → New query → Run
-- (après schema.sql).

-- ---------- 1. Espace de stockage PRIVÉ pour les zips ----------
-- Privé = personne ne peut lire les fichiers directement.
-- Notre serveur crée des liens temporaires (10 min) seulement pour les acheteurs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kits', 'kits', false, 52428800, array['application/zip', 'application/x-zip-compressed'])
on conflict (id) do nothing;
-- (52428800 octets = 50 Mo maximum par zip)

-- ---------- 2. Historique des téléchargements ----------
-- Sert à limiter à 10 téléchargements par jour et par kit,
-- et à savoir si un kit a été téléchargé (règle de remboursement).
create table public.downloads (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  product_id  text not null,
  created_at  timestamptz not null default now()
);

create index downloads_user_product_date on public.downloads (user_id, product_id, created_at);

alter table public.downloads enable row level security;

create policy "Téléchargements : je lis les miens"
  on public.downloads for select using (auth.uid() = user_id);
