// ===== Lumière.AI — mini-API (côté serveur) =====
// Ce fichier tourne dans Node, jamais dans le navigateur : c'est le seul endroit
// qui connaît les clés secrètes (Stripe + Supabase service_role).
//
//   GET  /api/config     → infos PUBLIQUES pour le navigateur (adresse Supabase + clé anon)
//   POST /api/checkout   → crée une page de paiement Stripe (il faut être connecté)
//   GET  /api/session    → vérifie un paiement et enregistre les achats dans le compte
//   GET  /api/download   → lien de téléchargement temporaire d'un kit acheté
//   POST /api/stripe-webhook → messages de Stripe (paiements, abonnements, remboursements)
//   /api/admin/...       → espace admin (réservé au compte ADMIN_EMAIL)
//
// SÉCURITÉ : on ne fait jamais confiance aux prix envoyés par le navigateur.
// On relit les vrais prix dans js/data.js à chaque commande.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { createMailer } from "./email.js";

// Offres « accès » (doivent correspondre à PRICING.pro dans data.js)
const PLANS = {
  "plan-Annuel": { name: "Lumière.AI — Accès Annuel", amount: 99, interval: "year" },
  "plan-À vie":  { name: "Lumière.AI — Accès à vie", amount: 279 },
};
const ADDON_MONTHLY = 10; // une app ajoutée au site d'un artisan
const KITS_BUCKET = "kits";     // espace de stockage privé Supabase (voir supabase/002_telechargements.sql)
const DOWNLOADS_PER_DAY = 10;   // par client et par produit
const CGV_VERSION = "2026-12-08"; // à changer à chaque modification de cgv.html

// Lit js/data.js (fichier prévu pour le navigateur) et récupère le catalogue
export function loadCatalog(root) {
  const code = fs.readFileSync(path.join(root, "js", "data.js"), "utf8");
  return vm.runInNewContext(code + "\n;({ PRODUCTS, ARTISAN_OFFERS })");
}

const cut = (v, n = 200) => String(v ?? "").slice(0, n);

const lineItem = (name, amountEuros, interval) => ({
  quantity: 1,
  price_data: {
    currency: "eur",
    unit_amount: Math.round(amountEuros * 100), // Stripe compte en centimes
    product_data: { name },
    ...(interval ? { recurring: { interval } } : {}),
  },
});

// Transforme le panier du navigateur en lignes de paiement Stripe
export function buildOrder(cart, { PRODUCTS, ARTISAN_OFFERS }) {
  const items = [];      // lignes Stripe
  const paidIds = [];    // ids à enregistrer dans le compte après paiement
  const freeIds = [];    // produits gratuits : enregistrés tout de suite
  const metadata = {};
  const intervals = new Set();
  let siteCount = 0;

  for (const c of cart) {
    const id = String(c.id || "");

    if (PLANS[id]) {
      const pl = PLANS[id];
      items.push(lineItem(pl.name, pl.amount, pl.interval));
      paidIds.push(id);
      if (pl.interval) intervals.add(pl.interval);
      continue;
    }

    if (id.startsWith("addon-")) {
      const p = PRODUCTS.find((x) => x.id === id.slice(6) && x.type === "app");
      if (!p) throw new Error("Option inconnue : " + id);
      items.push(lineItem(`Option ${p.name} (site artisan)`, ADDON_MONTHLY, "month"));
      paidIds.push(id);
      intervals.add("month");
      continue;
    }

    if (id.startsWith("site-")) {
      const offer = ARTISAN_OFFERS.find((o) => o.id === c.offer);
      const kit = PRODUCTS.find((x) => x.id === c.kit && x.type === "kit" && x.artisan);
      if (!offer || !kit) throw new Error("Commande de site incomplète");
      const i = c.infos || {};
      items.push(lineItem(`Création du site « ${cut(i.name, 60)} » — formule ${offer.name}`, offer.price));
      items.push(lineItem(`Hébergement & maintenance — formule ${offer.name}`, offer.monthly, "month"));
      intervals.add("month");

      // Les infos de l'artisan voyagent avec le paiement (visibles aussi dans Stripe)
      siteCount++;
      metadata[`site${siteCount}`] = cut(JSON.stringify({ nom: i.name, metier: i.job, ville: i.city, tel: i.phone, modele: kit.id, formule: offer.id }), 500);
      metadata[`site${siteCount}_details`] = cut(JSON.stringify({ accroche: i.tagline, horaires: i.hours, couleur: i.color, services: i.services }), 500);
      continue;
    }

    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) throw new Error("Produit inconnu : " + id);
    if (p.price > 0) {
      items.push(lineItem(`${p.name} — ${p.type === "kit" ? "kit + licence clients" : p.type}`, p.price));
      paidIds.push(id);
    } else {
      freeIds.push(id);
    }
  }

  if (intervals.size > 1) {
    throw new Error("L'accès Annuel (par an) et les forfaits mensuels doivent être payés séparément.");
  }
  metadata.items = cut(paidIds.join(","), 500);
  return { items, paidIds, freeIds, metadata, recurring: intervals.size > 0 };
}

// Transforme un id acheté en ligne de la table purchases
function purchaseRow(userId, id, { PRODUCTS }, sessionId, createdAt) {
  const base = { user_id: userId, product_id: id, stripe_session_id: sessionId };
  if (PLANS[id]) {
    const pl = PLANS[id];
    const expires = pl.interval === "year" ? new Date(createdAt.getTime() + 365 * 24 * 3600 * 1000).toISOString() : null;
    return { ...base, kind: "plan", amount: pl.amount, expires_at: expires };
  }
  if (id.startsWith("addon-")) return { ...base, kind: "addon", amount: ADDON_MONTHLY, expires_at: null };
  const p = PRODUCTS.find((x) => x.id === id);
  return p ? { ...base, kind: p.type, amount: p.price, expires_at: null } : null;
}

// Lit le corps JSON d'une requête
function readJSON(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 100_000) reject(new Error("Requête trop grosse"));
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("JSON invalide")); }
    });
  });
}

// Lit le corps brut d'une requête (nécessaire pour vérifier la signature Stripe)
function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export function createApi({ root, env: rawEnv }) {
  // Nettoie l'adresse Supabase : on garde seulement https://xxxx.supabase.co
  // (une adresse copiée avec /rest/v1/ à la fin provoque « Invalid path specified in request URL »)
  const env = { ...rawEnv };
  if (env.SUPABASE_URL) env.SUPABASE_URL = env.SUPABASE_URL.trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");

  const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;
  // Client Supabase « admin » (clé service_role) : peut écrire dans les tables
  const admin = env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    : null;
  const mailer = createMailer(env); // e-mails (actifs seulement si RESEND_API_KEY est dans .env)

  // Envoie la confirmation au client + la notification à toi, une seule fois par paiement
  async function notifyOrder(s) {
    if (!mailer.enabled) return "e-mails désactivés";

    // Anti-doublon : Stripe peut renvoyer le même événement
    const { error: dup } = await admin.from("email_log").insert({ key: "order:" + s.id });
    if (dup?.code === "23505") return "e-mails déjà envoyés";
    if (dup) console.error("[email] email_log :", dup.message, "(as-tu exécuté supabase/004_emails.sql ?)");

    const { data: lines } = await stripe.checkout.sessions.listLineItems(s.id, { limit: 100 });
    const items = lines.map((l) => ({ description: l.description, amount: l.amount_total, recurring: l.price?.recurring?.interval }));
    const sites = [];
    for (let n = 1; s.metadata?.[`site${n}`]; n++) {
      sites.push({ ...JSON.parse(s.metadata[`site${n}`]), ...JSON.parse(s.metadata[`site${n}_details`] || "{}") });
    }
    const email = s.customer_details?.email || s.customer_email;
    const { data: profile } = await admin.from("profiles").select("full_name").eq("id", s.client_reference_id).maybeSingle();

    const [a, b] = await Promise.all([
      mailer.orderConfirmation({ to: email, name: profile?.full_name, items, total: s.amount_total, hasSite: sites.length > 0 }),
      mailer.adminNotification({ customer: `${profile?.full_name || ""} <${email}>`, items, total: s.amount_total, sites }),
    ]);
    return `e-mails : client ${a ? "✓" : "✗"} · toi ${b ? "✓" : "✗"}`;
  }

  // Qui fait la requête ? On vérifie le jeton de connexion envoyé par le navigateur
  async function getUser(req) {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token || !admin) return null;
    const { data, error } = await admin.auth.getUser(token);
    return error ? null : data.user;
  }

  // Enregistre les achats d'un paiement validé (peut être appelé plusieurs fois sans doublon)
  async function fulfill(s) {
    const userId = s.client_reference_id;
    if (!userId || !admin) return false;
    const catalog = loadCatalog(root);
    const created = new Date(s.created * 1000);

    const ids = (s.metadata?.items || "").split(",").filter(Boolean);
    const rows = ids.map((id) => purchaseRow(userId, id, catalog, s.id, created)).filter(Boolean);
    if (rows.length) {
      const { error } = await admin.from("purchases").upsert(rows, { onConflict: "user_id,product_id" });
      if (error) throw new Error("Enregistrement des achats : " + error.message);
    }

    for (let n = 1; s.metadata?.[`site${n}`]; n++) {
      const a = JSON.parse(s.metadata[`site${n}`]);
      const b = JSON.parse(s.metadata[`site${n}_details`] || "{}");
      const { error } = await admin.from("site_orders").upsert({
        user_id: userId,
        stripe_session_id: s.id,
        position: n,
        kit_id: a.modele,
        offer: a.formule,
        infos: { ...a, ...b },
        stripe_subscription_id: typeof s.subscription === "string" ? s.subscription : s.subscription?.id || null,
      }, { onConflict: "stripe_session_id,position", ignoreDuplicates: true });
      if (error) throw new Error("Enregistrement du site : " + error.message);
    }
    return true;
  }

  // ---------- Webhook : abonnements ----------
  // Retrouve le client d'un abonnement (user_id dans les métadonnées,
  // sinon via la session de paiement qui l'a créé)
  async function userForSubscription(sub) {
    if (sub.metadata?.user_id) return sub.metadata.user_id;
    const { data } = await stripe.checkout.sessions.list({ subscription: sub.id, limit: 1 });
    return data[0]?.client_reference_id || null;
  }

  // Met à jour les droits selon l'état de l'abonnement (renouvelé, en retard, résilié)
  async function syncSubscription(sub) {
    const userId = await userForSubscription(sub);
    if (!userId) return "client introuvable";

    const active = ["active", "trialing", "past_due"].includes(sub.status);
    const periodEnd = sub.current_period_end || sub.items?.data?.[0]?.current_period_end; // selon la version de l'API
    const endedAt = sub.ended_at || sub.canceled_at || Math.floor(Date.now() / 1000);
    const expires = new Date((active ? periodEnd || endedAt : endedAt) * 1000).toISOString();

    // Accès Annuel et options d'apps : la date de fin suit la période payée
    const catalog = loadCatalog(root);
    const ids = (sub.metadata?.items || "").split(",").filter((id) => id === "plan-Annuel" || id.startsWith("addon-"));
    const rows = ids.map((id) => ({ ...purchaseRow(userId, id, catalog, null, new Date()), expires_at: expires }));
    if (rows.length) {
      const { error } = await admin.from("purchases").upsert(rows.map(({ stripe_session_id, ...r }) => r), { onConflict: "user_id,product_id" });
      if (error) throw new Error(error.message);
    }

    // Sites artisans : on garde l'état de l'abonnement (affiché dans « Mon compte »).
    // Résilié depuis le portail : reste actif jusqu'à la fin de la période → « canceling »
    const canceling = active && (sub.cancel_at_period_end || sub.cancel_at);
    const status = canceling ? "canceling" : sub.status;
    const { error } = await admin.from("site_orders").update({ subscription_status: status }).eq("stripe_subscription_id", sub.id);
    if (error) throw new Error(error.message);
    return `abonnement ${status}`;
  }

  // ---------- Webhook : remboursement ----------
  // Paiement unique remboursé en totalité → on retire les produits de ce paiement
  async function handleRefund(charge) {
    if (!charge.refunded || !charge.payment_intent) return "remboursement partiel ignoré";
    const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent.id;
    const { data } = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 });
    const session = data[0];
    if (!session) return "session introuvable";
    const { error } = await admin.from("purchases").delete().eq("stripe_session_id", session.id);
    if (error) throw new Error(error.message);
    return "produits retirés";
  }

  async function handleWebhook(req, res) {
    if (!env.STRIPE_WEBHOOK_SECRET) return send(res, 500, { error: "STRIPE_WEBHOOK_SECRET manquant dans le .env" });
    let event;
    try {
      // Vérifie que le message vient vraiment de Stripe (sinon n'importe qui pourrait s'offrir un kit)
      event = stripe.webhooks.constructEvent(await readRaw(req), req.headers["stripe-signature"], env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      return send(res, 400, { error: "Signature invalide : " + err.message });
    }

    const o = event.data.object;
    let result = "ignoré";
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (o.payment_status === "paid" || o.payment_status === "no_payment_required") {
          await fulfill(o);
          result = "achats enregistrés · " + (await notifyOrder(o).catch((e) => "e-mails : erreur " + e.message));
        }
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        result = await syncSubscription(o);
        break;
      case "charge.refunded":
        result = await handleRefund(o);
        break;
    }
    console.log(`[webhook] ${event.type} → ${result}`);
    return send(res, 200, { received: true });
  }

  return async function api(req, res, next) {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith("/api/")) return next();

    try {
      // --- Infos publiques pour le navigateur ---
      if (req.method === "GET" && url.pathname === "/api/config") {
        return send(res, 200, {
          supabaseUrl: env.SUPABASE_URL || null,
          supabaseAnonKey: env.SUPABASE_ANON_KEY || null, // clé publique, faite pour le navigateur
        });
      }

      if (!stripe) return send(res, 500, { error: "Clé Stripe manquante : ajoute STRIPE_SECRET_KEY dans le fichier .env puis relance npm run dev." });
      if (!admin) return send(res, 500, { error: "Supabase n'est pas configuré : ajoute SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans le fichier .env puis relance npm run dev." });

      // --- Messages envoyés par Stripe (paiements, abonnements, remboursements) ---
      if (req.method === "POST" && url.pathname === "/api/stripe-webhook") return handleWebhook(req, res);

      // --- Créer une page de paiement ---
      if (req.method === "POST" && url.pathname === "/api/checkout") {
        const user = await getUser(req);
        if (!user) return send(res, 401, { error: "Connecte-toi pour payer.", login: true });

        const { cart, acceptedTerms } = await readJSON(req);
        if (!Array.isArray(cart) || cart.length === 0) return send(res, 400, { error: "Panier vide" });
        if (acceptedTerms !== true) return send(res, 400, { error: "Accepte les CGV pour continuer." });
        // Preuve de l'acceptation des CGV (version = date de mise à jour des CGV)
        const terms = { cgv_accepted_at: new Date().toISOString(), cgv_version: CGV_VERSION };

        const catalog = loadCatalog(root);
        const order = buildOrder(cart, catalog);

        // Les produits gratuits vont directement dans le compte
        if (order.freeIds.length) {
          const rows = order.freeIds.map((id) => purchaseRow(user.id, id, catalog, null, new Date()));
          const { error } = await admin.from("purchases").upsert(rows, { onConflict: "user_id,product_id" });
          if (error) throw new Error(error.message);
        }
        if (order.items.length === 0) return send(res, 200, { free: true });

        // En ligne (Vercel) l'adresse est en https ; en local, en http
        const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0];
        const origin = `${proto}://${req.headers["x-forwarded-host"] || req.headers.host}`;
        const session = await stripe.checkout.sessions.create({
          mode: order.recurring ? "subscription" : "payment",
          line_items: order.items,
          metadata: { ...order.metadata, ...terms, user_id: user.id }, // user_id : retrouvé aussi sur l'abonnement
          client_reference_id: user.id, // relie le paiement au compte client
          customer_email: user.email,
          ...(order.recurring ? { subscription_data: { metadata: { ...order.metadata, user_id: user.id } } } : {}),
          // Managed Payments (Stripe = vendeur officiel) n'accepte pas les services faits
          // par un humain comme la création d'un site artisan : on le désactive.
          managed_payments: { enabled: false },
          locale: "fr",
          allow_promotion_codes: true,
          billing_address_collection: "auto",
          success_url: `${origin}/merci.html?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/index.html?paiement=annule`,
        });
        return send(res, 200, { url: session.url });
      }

      // --- Vérifier un paiement + l'enregistrer dans le compte (page merci) ---
      if (req.method === "GET" && url.pathname === "/api/session") {
        const id = url.searchParams.get("id") || "";
        if (!id.startsWith("cs_")) return send(res, 400, { error: "Identifiant invalide" });
        const s = await stripe.checkout.sessions.retrieve(id);
        const paid = s.payment_status === "paid" || s.payment_status === "no_payment_required";
        const saved = paid ? await fulfill(s) : false;
        return send(res, 200, {
          paid,
          saved,
          email: s.customer_details?.email || "",
          amount: (s.amount_total || 0) / 100,
          subscription: s.mode === "subscription",
        });
      }

      // --- Télécharger un kit acheté (lien temporaire de 10 minutes) ---
      if (req.method === "GET" && url.pathname === "/api/download") {
        const user = await getUser(req);
        if (!user) return send(res, 401, { error: "Connecte-toi pour télécharger.", login: true });

        const id = url.searchParams.get("id") || "";
        const p = loadCatalog(root).PRODUCTS.find((x) => x.id === id);
        if (!p) return send(res, 404, { error: "Produit inconnu" });
        if (!p.file) return send(res, 404, { error: "Ce kit n'est pas encore disponible au téléchargement." });

        // 1. A-t-il le droit ? (achat du produit, ou accès Annuel valide, ou accès à vie)
        const { data: rights, error: e1 } = await admin
          .from("purchases").select("product_id, expires_at")
          .eq("user_id", user.id).in("product_id", [id, "plan-Annuel", "plan-À vie"]);
        if (e1) throw new Error(e1.message);
        const ok = (rights || []).some((r) => !r.expires_at || new Date(r.expires_at) > new Date());
        if (!ok) return send(res, 403, { error: "Tu n'as pas acheté ce produit." });

        // 2. Limite : 10 téléchargements par jour et par produit
        const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const { count, error: e2 } = await admin
          .from("downloads").select("id", { count: "exact", head: true })
          .eq("user_id", user.id).eq("product_id", id).gte("created_at", since);
        if (e2) throw new Error(e2.message);
        if (count >= DOWNLOADS_PER_DAY) return send(res, 429, { error: `Limite atteinte : ${DOWNLOADS_PER_DAY} téléchargements par jour pour ce produit. Réessaie demain.` });

        // 3. Lien temporaire vers le zip privé
        const { data: signed, error: e3 } = await admin.storage
          .from(KITS_BUCKET).createSignedUrl(p.file, 600, { download: true });
        if (e3) throw new Error("Fichier introuvable dans le stockage : " + e3.message);

        await admin.from("downloads").insert({ user_id: user.id, product_id: id });
        return send(res, 200, { url: signed.signedUrl, left: DOWNLOADS_PER_DAY - count - 1 });
      }

      // --- Portail client Stripe : résilier, changer de carte, télécharger ses factures ---
      if (req.method === "POST" && url.pathname === "/api/portal") {
        const user = await getUser(req);
        if (!user) return send(res, 401, { error: "Connecte-toi pour gérer tes abonnements.", login: true });

        // On retrouve le client Stripe grâce à l'identifiant du compte, enregistré
        // dans chaque abonnement (metadata.user_id) : impossible d'ouvrir celui d'un autre.
        let customer = null;
        try {
          const { data } = await stripe.subscriptions.search({ query: `metadata['user_id']:'${user.id.replace(/[^a-f0-9-]/gi, "")}'`, limit: 1 });
          customer = data[0]?.customer || null;
        } catch { /* recherche indisponible : on passe à l'e-mail */ }
        if (!customer) {
          // Abonnement tout juste créé (la recherche Stripe a ~1 min de retard) : même e-mail que le compte
          const { data } = await stripe.customers.list({ email: user.email, limit: 1 });
          customer = data[0]?.id || null;
        }
        if (!customer) return send(res, 404, { error: "Aucun abonnement trouvé pour ce compte." });

        const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0];
        const origin = `${proto}://${req.headers["x-forwarded-host"] || req.headers.host}`;
        try {
          const portal = await stripe.billingPortal.sessions.create({
            customer: typeof customer === "string" ? customer : customer.id,
            return_url: `${origin}/compte.html`,
            locale: "fr",
          });
          return send(res, 200, { url: portal.url });
        } catch (err) {
          // Le portail doit être activé une fois dans le tableau de bord Stripe
          if (/configuration/i.test(err.message)) {
            console.error("[portal]", err.message);
            return send(res, 503, { error: "Le portail client n'est pas encore activé. Écris-nous pour gérer ton abonnement." });
          }
          throw err;
        }
      }

      // ========== Espace admin (réservé au compte ADMIN_EMAIL) ==========
      if (url.pathname.startsWith("/api/admin/")) {
        const user = await getUser(req);
        const isAdmin = Boolean(user && env.ADMIN_EMAIL && user.email?.toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase());

        // Le navigateur demande juste « suis-je admin ? » (pour afficher le lien)
        if (req.method === "GET" && url.pathname === "/api/admin/me") return send(res, 200, { admin: isAdmin });
        if (!isAdmin) return send(res, 403, { error: "Accès réservé à l'administrateur." });

        // --- Toutes les données du tableau de bord ---
        if (req.method === "GET" && url.pathname === "/api/admin/overview") {
          const [p, b, s] = await Promise.all([
            admin.from("profiles").select("id, email, full_name, role, created_at").order("created_at", { ascending: false }),
            admin.from("purchases").select("user_id, product_id, kind, amount, expires_at, created_at").order("created_at", { ascending: false }),
            admin.from("site_orders").select("*").order("created_at", { ascending: false }),
          ]);
          for (const r of [p, b, s]) if (r.error) throw new Error(r.error.message);
          const { ARTISAN_OFFERS } = loadCatalog(root);
          const offer = (id) => ARTISAN_OFFERS.find((o) => o.id === id) || { price: 0, monthly: 0 };
          const now = new Date();
          const active = (r) => !r.expires_at || new Date(r.expires_at) > now;
          const subActive = (o) => !["canceled", "unpaid"].includes(o.subscription_status);

          const sales = b.data.filter((r) => r.kind !== "addon").reduce((t, r) => t + Number(r.amount), 0)
            + s.data.reduce((t, o) => t + offer(o.offer).price, 0);
          const mrr = s.data.filter(subActive).reduce((t, o) => t + offer(o.offer).monthly, 0)
            + b.data.filter((r) => r.kind === "addon" && active(r)).reduce((t, r) => t + Number(r.amount), 0)
            + b.data.filter((r) => r.product_id === "plan-Annuel" && active(r)).length * (99 / 12);

          return send(res, 200, {
            stats: {
              customers: p.data.length,
              sales: Math.round(sales),
              mrr: Math.round(mrr),
              pendingSites: s.data.filter((o) => o.status !== "en_ligne" && subActive(o)).length,
            },
            profiles: p.data,
            purchases: b.data,
            sites: s.data,
          });
        }

        // --- Changer le statut d'un site (+ e-mail au client) ---
        if (req.method === "POST" && url.pathname === "/api/admin/site") {
          const { id, status, site_url, notify } = await readJSON(req);
          if (!["en_attente", "en_cours", "en_ligne"].includes(status)) return send(res, 400, { error: "Statut invalide" });
          const cleanUrl = String(site_url || "").trim();
          if (cleanUrl && !/^https?:\/\/\S+$/.test(cleanUrl)) return send(res, 400, { error: "L'adresse du site doit commencer par https://" });

          const { data: before, error: e0 } = await admin.from("site_orders").select("*").eq("id", id).maybeSingle();
          if (e0 || !before) return send(res, 404, { error: "Commande introuvable" });

          const { error: e1 } = await admin.from("site_orders").update({
            status,
            site_url: cleanUrl || null,
            ...(status !== before.status ? { status_updated_at: new Date().toISOString() } : {}),
          }).eq("id", id);
          if (e1) throw new Error(e1.message);

          // E-mail au client seulement si le statut change (et si la case est cochée)
          let emailed = false;
          if (notify && status !== before.status && status !== "en_attente") {
            const { data: prof } = await admin.from("profiles").select("email, full_name").eq("id", before.user_id).maybeSingle();
            emailed = await mailer.siteStatus({ to: prof?.email, name: prof?.full_name, siteName: before.infos?.nom || "ton site", status, url: cleanUrl });
          }
          return send(res, 200, { ok: true, emailed });
        }

        return send(res, 404, { error: "Route admin inconnue" });
      }

      return send(res, 404, { error: "Route inconnue" });
    } catch (err) {
      console.error("[api]", err.message);
      return send(res, 400, { error: err.message });
    }
  };
}
