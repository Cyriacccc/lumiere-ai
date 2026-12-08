-- ===== Lumière.AI — suivi des abonnements (webhook Stripe) =====
-- À coller une seule fois dans Supabase → SQL Editor → New query → Run
-- (après schema.sql et 002_telechargements.sql).

-- État de l'abonnement mensuel d'un site artisan, tenu à jour par le webhook Stripe :
-- active (payé) · past_due (paiement en retard) · canceled (résilié) · unpaid (impayé)
alter table public.site_orders
  add column if not exists subscription_status text;
