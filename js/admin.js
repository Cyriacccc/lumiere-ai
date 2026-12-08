// ===== Lumière.AI — espace admin =====
// Les données viennent de /api/admin/... : le serveur vérifie que tu es bien
// connecté avec le compte ADMIN_EMAIL (sinon il refuse).

const root = $("#admin");
let data = null;
let siteFilter = "todo"; // "todo" (à faire) ou "all"

const STATUS_LABEL = { en_attente: "En attente", en_cours: "En cours", en_ligne: "En ligne" };
const SUB_LABEL = { active: "Abonnement actif", past_due: "Paiement en retard", canceling: "Résiliation prévue", canceled: "Résilié", unpaid: "Impayé" };
const dateFr = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const eur = (n) => Math.round(n).toLocaleString("fr-FR") + " €";

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await authToken()), ...(options.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || "Erreur"), { status: res.status });
  return json;
}

// ---------- Affichage ----------
function message(title, text, link) {
  root.innerHTML = `<div class="container auth-wrap"><div class="auth-card"><h1>${title}</h1><p class="muted">${text}</p>${link || ""}</div></div>`;
}

async function load() {
  await sbReady;
  if (!sb) return message("Comptes pas configurés", "Configure Supabase dans le fichier .env.");
  if (!user) return message("Connexion requise", "Connecte-toi avec ton compte administrateur.", `<a class="btn btn-primary btn-block" href="compte.html">Se connecter</a>`);
  try {
    data = await api("/api/admin/overview");
    render();
  } catch (err) {
    if (err.status === 403) return message("Accès réservé", "Cet espace est réservé à l'administrateur de Lumière.AI.", `<a class="btn btn-ghost btn-block" href="index.html">Retour à l'accueil</a>`);
    message("Erreur", esc(err.message));
  }
}

function render() {
  const { stats, profiles, purchases, sites } = data;
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const shownSites = siteFilter === "todo" ? sites.filter((s) => s.status !== "en_ligne" && !["canceled", "unpaid"].includes(s.subscription_status)) : sites;

  root.innerHTML = `
  <div class="container">
    <div class="account-head">
      <div><span class="eyebrow">Tableau de bord</span><h1>Bonjour patron 👋</h1></div>
      <button class="btn btn-ghost" id="refresh">↻ Actualiser</button>
    </div>

    <div class="kpis">
      <div class="kpi"><span>Clients</span><b>${stats.customers}</b></div>
      <div class="kpi"><span>Ventes totales</span><b>${eur(stats.sales)}</b></div>
      <div class="kpi"><span>Revenus mensuels récurrents</span><b>${eur(stats.mrr)}<small>/mois</small></b></div>
      <div class="kpi ${stats.pendingSites ? "kpi-alert" : ""}"><span>Sites à construire</span><b>${stats.pendingSites}</b></div>
    </div>

    <section class="account-block" id="sites">
      <h2>Sites artisans
        <span class="mini-tabs">
          <button class="${siteFilter === "todo" ? "active" : ""}" data-filter="todo">À faire</button>
          <button class="${siteFilter === "all" ? "active" : ""}" data-filter="all">Tous (${sites.length})</button>
        </span>
      </h2>
      ${shownSites.length ? shownSites.map((s) => siteCard(s, byId[s.user_id])).join("") : `<p class="muted empty">${siteFilter === "todo" ? "Rien à faire pour l'instant 🎉" : "Aucune commande de site."}</p>`}
    </section>

    <section class="account-block" id="ventes">
      <h2>Dernières ventes <small>${purchases.length}</small></h2>
      ${purchases.length ? `<div class="table-wrap"><table class="admin-table">
        <thead><tr><th>Date</th><th>Client</th><th>Produit</th><th>Type</th><th class="num">Montant</th></tr></thead>
        <tbody>${purchases.slice(0, 50).map((r) => `
          <tr>
            <td>${dateFr(r.created_at)}</td>
            <td>${esc(byId[r.user_id]?.email || "—")}</td>
            <td>${esc(productLabel(r.product_id))}</td>
            <td>${{ kit: "Kit", app: "App", bloc: "Bloc", plan: "Accès", addon: "Option" }[r.kind] || r.kind}</td>
            <td class="num">${Number(r.amount) ? eur(r.amount) + (r.kind === "addon" ? "/mois" : "") : "Gratuit"}</td>
          </tr>`).join("")}</tbody>
      </table></div>` : `<p class="muted empty">Aucune vente pour l'instant.</p>`}
    </section>

    <section class="account-block" id="clients">
      <h2>Clients <small>${profiles.length}</small></h2>
      <div class="table-wrap"><table class="admin-table">
        <thead><tr><th>Nom</th><th>E-mail</th><th>Profil</th><th>Inscrit le</th><th class="num">Achats</th><th class="num">Dépensé</th></tr></thead>
        <tbody>${profiles.map((p) => {
          const mine = purchases.filter((r) => r.user_id === p.id && r.kind !== "addon");
          const siteSpend = sites.filter((s) => s.user_id === p.id).reduce((t, s) => t + (ARTISAN_OFFERS.find((o) => o.id === s.offer)?.price || 0), 0);
          return `<tr>
            <td>${esc(p.full_name || "—")}</td>
            <td>${esc(p.email || "")}</td>
            <td>${p.role === "artisan" ? "Artisan" : "Créateur"}</td>
            <td>${dateFr(p.created_at)}</td>
            <td class="num">${mine.length + sites.filter((s) => s.user_id === p.id).length}</td>
            <td class="num">${eur(mine.reduce((t, r) => t + Number(r.amount), 0) + siteSpend)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>
    </section>
  </div>`;
}

function productLabel(id) {
  if (id === "plan-Annuel") return "Accès Annuel";
  if (id === "plan-À vie") return "Accès à vie";
  if (id.startsWith("addon-")) return (findProduct(id.slice(6))?.name || id) + " (option site)";
  return findProduct(id)?.name || id;
}

function siteCard(s, client) {
  const i = s.infos || {};
  const kit = findProduct(s.kit_id);
  const offer = ARTISAN_OFFERS.find((o) => o.id === s.offer);
  const services = String(i.services || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const tel = String(i.tel || "").replace(/[^\d+]/g, "");
  return `
  <article class="site-card" data-id="${s.id}">
    <div class="site-card-head">
      <div>
        <h3>${esc(i.nom || "Site sans nom")}</h3>
        <p class="muted">${esc(client?.full_name || "")} · ${esc(client?.email || "")} · commandé le ${dateFr(s.created_at)}</p>
      </div>
      <div class="badges-inline">
        ${s.subscription_status ? `<span class="status ${s.subscription_status === "active" ? "on" : ["past_due", "canceling"].includes(s.subscription_status) ? "wait" : ""}">${SUB_LABEL[s.subscription_status] || s.subscription_status}</span>` : ""}
        <span class="status ${s.status === "en_ligne" ? "on" : "wait"}">${STATUS_LABEL[s.status]}</span>
      </div>
    </div>

    <div class="site-details">
      <div><span>Modèle</span><b>${kit ? `<a href="${productUrl(kit)}" target="_blank">${esc(kit.name)}</a>` : esc(s.kit_id)}</b></div>
      <div><span>Formule</span><b>${esc(offer?.name || s.offer)} · ${offer ? `${offer.price} € + ${offer.monthly} €/mois` : ""}</b></div>
      <div><span>Métier</span><b>${esc(i.metier || "—")}</b></div>
      <div><span>Ville</span><b>${esc(i.ville || "—")}</b></div>
      <div><span>Téléphone</span><b>${tel ? `<a href="tel:${esc(tel)}">${esc(i.tel)}</a>` : "—"}</b></div>
      <div><span>Horaires</span><b>${esc(i.horaires || "—")}</b></div>
      <div><span>Couleur</span><b><i class="swatch" style="background:${/^#[0-9a-f]{3,8}$/i.test(i.couleur || "") ? i.couleur : "transparent"}"></i>${esc(i.couleur || "—")}</b></div>
      <div class="wide"><span>Accroche</span><b>${esc(i.accroche || "—")}</b></div>
      <div class="wide"><span>Services</span><b>${services.length ? services.map(esc).join(" · ") : "—"}</b></div>
    </div>

    <form class="site-form">
      <label>Statut
        <select name="status">
          ${Object.entries(STATUS_LABEL).map(([v, l]) => `<option value="${v}" ${v === s.status ? "selected" : ""}>${l}</option>`).join("")}
        </select>
      </label>
      <label class="grow">Adresse du site en ligne
        <input name="site_url" placeholder="https://dupont-plomberie.fr" value="${esc(s.site_url || "")}" />
      </label>
      <label class="check"><input type="checkbox" name="notify" checked /> Prévenir le client par e-mail</label>
      <button class="btn btn-primary">Enregistrer</button>
    </form>
    ${s.status_updated_at ? `<p class="fine">Statut modifié le ${dateFr(s.status_updated_at)}</p>` : ""}
  </article>`;
}

// ---------- Actions ----------
async function saveSite(form) {
  const card = form.closest(".site-card");
  const f = new FormData(form);
  const btn = form.querySelector("button");
  btn.disabled = true;
  btn.textContent = "Enregistrement…";
  try {
    const r = await api("/api/admin/site", {
      method: "POST",
      body: JSON.stringify({ id: Number(card.dataset.id), status: f.get("status"), site_url: f.get("site_url"), notify: f.get("notify") === "on" }),
    });
    toast(r.emailed ? "Enregistré ✓ · e-mail envoyé au client" : "Enregistré ✓");
    data = await api("/api/admin/overview");
    render();
  } catch (err) {
    toast(err.message);
    btn.disabled = false;
    btn.textContent = "Enregistrer";
  }
}

document.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  if (el.dataset.filter) { siteFilter = el.dataset.filter; render(); }
  if (el.id === "refresh") { data = await api("/api/admin/overview"); render(); toast("Données à jour"); }
});

document.addEventListener("submit", (e) => {
  if (e.target.classList.contains("site-form")) { e.preventDefault(); saveSite(e.target); }
});

document.addEventListener("auth:change", load);
load();
