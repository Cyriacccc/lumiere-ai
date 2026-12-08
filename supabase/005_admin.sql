-- ===== Lumière.AI — espace admin =====
-- À coller une seule fois dans Supabase → SQL Editor → New query → Run.

-- Adresse du site une fois publié (remplie depuis l'espace admin,
-- visible par le client dans « Mon compte → Mes sites »)
alter table public.site_orders
  add column if not exists site_url text;

-- Date du dernier changement de statut (affichée dans l'admin)
alter table public.site_orders
  add column if not exists status_updated_at timestamptz;
