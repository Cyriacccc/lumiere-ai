-- ===== Lumière.AI — e-mails envoyés (anti-doublon) =====
-- À coller une seule fois dans Supabase → SQL Editor → New query → Run.
--
-- Stripe peut renvoyer un même événement plusieurs fois : avant d'envoyer
-- un e-mail, le serveur note une « clé » ici (ex : order:cs_test_123).
-- Si la clé existe déjà, l'e-mail a déjà été envoyé → on ne le renvoie pas.

create table public.email_log (
  key         text primary key,
  created_at  timestamptz not null default now()
);

-- Sécurité activée, sans aucune règle : seul le serveur (clé service_role) y accède
alter table public.email_log enable row level security;
