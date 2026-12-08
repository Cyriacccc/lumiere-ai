-- ===== Lumière.AI — base de données Supabase =====
-- À coller une seule fois dans Supabase → SQL Editor → New query → Run.
--
-- Sécurité (RLS) : chaque client ne peut LIRE que ses propres lignes.
-- Personne ne peut écrire depuis le navigateur : les achats sont enregistrés
-- uniquement par notre serveur (avec la clé service_role), après vérification Stripe.

-- ---------- 1. Profils ----------
create table public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'pro' check (role in ('pro', 'artisan')),
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profil : je lis le mien"
  on public.profiles for select using (auth.uid() = id);

create policy "Profil : je modifie le mien"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Crée automatiquement le profil à l'inscription (nom + pro/artisan choisis dans le formulaire)
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    case when new.raw_user_meta_data ->> 'role' = 'artisan' then 'artisan' else 'pro' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 2. Achats (kits, apps, blocs, accès, options) ----------
create table public.purchases (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references auth.users on delete cascade,
  product_id         text not null,          -- ex : "aube", "plan-Annuel", "addon-agenda"
  kind               text not null,          -- kit | app | bloc | plan | addon
  amount             numeric not null default 0,
  stripe_session_id  text,
  expires_at         timestamptz,            -- rempli pour l'accès Annuel
  created_at         timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.purchases enable row level security;

create policy "Achats : je lis les miens"
  on public.purchases for select using (auth.uid() = user_id);

-- ---------- 3. Commandes de sites artisans ----------
create table public.site_orders (
  id                      bigint generated always as identity primary key,
  user_id                 uuid not null references auth.users on delete cascade,
  stripe_session_id       text not null,
  position                int not null default 1,
  kit_id                  text not null,
  offer                   text not null,     -- essentiel | pro | premium
  infos                   jsonb not null default '{}',  -- nom, métier, ville, services…
  status                  text not null default 'en_attente'
                          check (status in ('en_attente', 'en_cours', 'en_ligne')),
  stripe_subscription_id  text,
  created_at              timestamptz not null default now(),
  unique (stripe_session_id, position)
);

alter table public.site_orders enable row level security;

create policy "Sites : je lis les miens"
  on public.site_orders for select using (auth.uid() = user_id);
