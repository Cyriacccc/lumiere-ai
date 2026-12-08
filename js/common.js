// ===== Lumière.AI — code partagé entre toutes les pages =====
// (accueil, page produit, compte, merci)

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const euro = (n) => (n === 0 ? "Gratuit" : n + " €");
const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mon-site";

// ---------- Profil (pro ou artisan), mémorisé d'une page à l'autre ----------
function getAudience() { return localStorage.getItem("lumiere-audience") || "pro"; }
function storeAudience(a) { localStorage.setItem("lumiere-audience", a); }

// ---------- Infos produit ----------
const TYPE_LABEL = { kit: "Kits", app: "Apps", bloc: "Blocs" };
const productCode = (p) => "LM-" + String(PRODUCTS.indexOf(p) + 1).padStart(2, "0");
const productUrl = (p) => "kit.html?id=" + p.id;
const findProduct = (id) => PRODUCTS.find((p) => p.id === id);

// ---------- Comptes clients (Supabase) ----------
// La bibliothèque Supabase est chargée depuis un CDN dans chaque page HTML.
// L'adresse du projet et la clé publique viennent de notre API (/api/config → fichier .env).
let sb = null;          // client Supabase (reste null si non configuré)
let user = null;        // utilisateur connecté (null = déconnecté)
let owned = new Set();  // ids des produits achetés par l'utilisateur

const sbReady = (async () => {
  try {
    const cfg = await (await fetch("/api/config")).json();
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) return null;
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const { data } = await sb.auth.getSession();
    await setUser(data.session?.user || null);
    // Connexion / déconnexion (y compris dans un autre onglet)
    sb.auth.onAuthStateChange((_event, session) => {
      const u = session?.user || null;
      if ((u?.id || null) !== (user?.id || null)) setTimeout(() => setUser(u), 0);
    });
    return sb;
  } catch {
    return null; // site ouvert sans npm run dev, ou Supabase pas encore configuré
  }
})();

async function setUser(u) {
  user = u;
  await refreshOwned();
  const btn = $(".header-actions [data-open='login']");
  if (btn) btn.textContent = user ? "Mon compte" : "Connexion";
  document.dispatchEvent(new Event("auth:change")); // chaque page peut se redessiner
}

async function refreshOwned() {
  owned = new Set();
  if (!user || !sb) return;
  const { data } = await sb.from("purchases").select("product_id, expires_at");
  (data || []).forEach((r) => {
    if (!r.expires_at || new Date(r.expires_at) > new Date()) owned.add(r.product_id);
  });
}

// Un produit est « à moi » si je l'ai acheté, ou si j'ai l'accès Annuel / à vie
const hasAllAccess = () => owned.has("plan-Annuel") || owned.has("plan-À vie");
const owns = (id) => owned.has(id) || (hasAllAccess() && PRODUCTS.some((p) => p.id === id));

async function authToken() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token || null;
}

// ---------- Panier (stocké dans le navigateur) ----------
let cart = JSON.parse(localStorage.getItem("lumiere-cart") || "[]");
const inCart = (id) => cart.some((c) => c.id === id);

function saveCart() {
  localStorage.setItem("lumiere-cart", JSON.stringify(cart));
  const n = $("#cart-count");
  if (n) n.textContent = cart.length;
  document.dispatchEvent(new Event("cart:change")); // chaque page peut se redessiner
}

function addToCart(item) {
  if (owns(item.id)) return toast("Tu l'as déjà : il est dans ton compte");
  if (inCart(item.id)) return toast("Déjà dans ton panier");
  cart.push(item);
  saveCart();
  toast(`« ${item.name} » ajouté au panier`);
}

function addProductToCart(p) {
  addToCart({ id: p.id, name: p.name, price: p.price, detail: p.type === "kit" ? "Kit + licence clients" : TYPE_LABEL[p.type].slice(0, -1) });
}

function cartHTML() {
  if (!cart.length) return `<h3>Ton panier</h3><p>Ton panier est vide pour l'instant.</p>`;
  const total = cart.reduce((s, c) => s + c.price, 0);
  const monthly = cart.reduce((s, c) => s + (c.monthly || 0), 0);
  const label = total > 0 ? `Payer ${total} €` : monthly > 0 ? "Souscrire" : "Obtenir gratuitement";
  return `
    <h3>Ton panier</h3>
    ${cart.map((c) => `<div class="cart-line"><span>${esc(c.name)}<br><small class="muted">${esc(c.detail || "")}</small></span><span>${c.price || !c.monthly ? euro(c.price) : c.monthly + " €/mois"} <button data-remove="${c.id}">retirer</button></span></div>`).join("")}
    <div class="cart-total"><span>Aujourd'hui</span><span>${total} €</span></div>
    ${monthly ? `<div class="cart-total cart-monthly"><span>Puis chaque mois</span><span>${monthly} €/mois</span></div>` : ""}
    <label class="cgv-check"><input type="checkbox" id="cgv-ok" />
      <span>J'accepte les <a href="cgv.html" target="_blank">conditions générales de vente</a>. Pour les contenus numériques, je demande l'accès immédiat et je renonce à mon droit de rétractation dès le téléchargement${cart.some((c) => c.offer) ? " ; pour mon site, je demande que sa création commence sans attendre la fin du délai de rétractation" : ""}.</span>
    </label>
    <button class="btn btn-primary btn-block" data-checkout>${label}</button>
    <p class="fine center">🔒 Paiement sécurisé par Stripe · carte, Apple Pay, Google Pay</p>`;
}

// Envoie le panier à notre API, qui crée la page de paiement Stripe
const loginNeededHTML = () => `
  <h3>Connecte-toi pour continuer</h3>
  <p>Un compte gratuit te permet de retrouver tes kits, tes téléchargements et le suivi de ton site. Ton panier est gardé.</p>
  <a class="btn btn-primary btn-block" href="compte.html?next=panier">Se connecter ou créer un compte</a>`;

async function checkout(btn) {
  // Acceptation des CGV obligatoire (preuve gardée dans la commande Stripe)
  const cgv = $("#cgv-ok");
  if (cgv && !cgv.checked) {
    cgv.closest(".cgv-check").classList.add("needed");
    return toast("Coche la case pour accepter les CGV");
  }
  btn.disabled = true;
  btn.textContent = "Redirection vers le paiement…";
  try {
    await sbReady;
    if (location.protocol !== "file:" && sb && !user) return openModal(loginNeededHTML());
    const token = await authToken();
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify({ cart: cart.map(({ id, offer, kit, infos }) => ({ id, offer, kit, infos })), acceptedTerms: true }),
    });
    const data = await res.json().catch(() => ({ error: "Le serveur ne répond pas. Lance le site avec npm run dev." }));
    if (data.login) return openModal(loginNeededHTML());
    if (!res.ok) throw new Error(data.error || "Erreur de paiement");
    if (data.free) {
      cart = [];
      saveCart();
      closeModal();
      await refreshOwned();
      document.dispatchEvent(new Event("auth:change"));
      return toast("C'est à toi ! Retrouve-le dans « Mon compte »");
    }
    location.href = data.url; // page de paiement Stripe
  } catch (err) {
    const msg = location.protocol === "file:" ? "Le paiement ne marche qu'avec npm run dev (pas en double-cliquant sur le fichier)." : err.message;
    openModal(cartHTML() + `<p class="pay-error">${esc(msg)}</p>`);
  }
}

// ---------- Carte produit (utilisée sur l'accueil et dans « Produits similaires ») ----------
function cardHTML(p, audience) {
  const isArtisan = audience === "artisan";
  const badges = [
    p.price === 0 && !isArtisan ? `<span class="badge green">Gratuit</span>` : "",
    p.loved >= 93 ? `<span class="badge gold">Coup de cœur</span>` : "",
    p.added >= 26 ? `<span class="badge">Nouveau</span>` : "",
  ].join("");

  const url = productUrl(p);
  let price, actions;
  if (isArtisan) {
    price = p.type === "kit" ? "dès 290 €" : "+ 10 €/mois";
    actions = p.type === "kit"
      ? `<a class="btn btn-ghost" href="${url}">Voir le modèle</a><button class="btn btn-primary" data-use="${p.id}">Utiliser</button>`
      : `<a class="btn btn-ghost" href="${url}">Détails</a><button class="btn btn-primary" data-addon="${p.id}">Ajouter</button>`;
  } else {
    price = euro(p.price);
    const voir = { kit: "Voir le kit", app: "Voir l'app", bloc: "Voir le bloc" }[p.type];
    actions = `<a class="btn btn-ghost" href="${url}">${voir}</a>` + (owns(p.id)
      ? `<a class="btn btn-owned" href="compte.html">Dans ton compte ✓</a>`
      : `<button class="btn btn-primary" data-add="${p.id}">${inCart(p.id) ? "Dans le panier ✓" : p.price === 0 ? "Obtenir" : "Ajouter"}</button>`);
  }

  return `
  <article class="card">
    <a href="${url}" class="poster ${p.img ? "has-img" : ""}" style="background: radial-gradient(circle at 70% 20%, ${p.colors[1]}55, transparent 60%), linear-gradient(135deg, ${p.colors[0]}, #0d0b10);">
      ${p.img ? `<img class="poster-img" src="${p.img}" alt="${esc(p.name)} — ${esc(p.cat)}" loading="lazy" />` : ""}
      <div class="poster-mock"><i></i><i></i><i></i></div>
      <div class="badges">${badges}</div>
      <div class="poster-icon">${p.icon}</div>
      <div class="poster-name">${esc(p.name)}</div>
    </a>
    <div class="card-body">
      <div class="card-meta"><span>${esc(p.cat)}</span><span>${productCode(p)} · ♥ ${p.loved}</span></div>
      <div class="card-title"><h3><a href="${url}">${esc(p.name)}</a></h3><span class="price">${price}</span></div>
      <p class="card-desc">${esc(p.desc)}</p>
      ${!isArtisan && p.artisan && p.type === "kit" ? `<span class="artisan-line">✓ Aussi proposé en site clé en main aux artisans</span>` : ""}
      <div class="card-actions">${actions}</div>
    </div>
  </article>`;
}

// ---------- Aperçu d'un site artisan ----------
function previewHTML(d) {
  const services = d.services.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 6);
  return `
    <div class="pv-nav"><b>${esc(d.name)}</b><span>📞 ${esc(d.phone)}</span></div>
    <div class="pv-hero">
      <small>${esc(d.job)} · ${esc(d.city)}</small>
      <h3>${esc(d.name)}</h3>
      <p>${esc(d.tagline)}</p>
      <div class="pv-btns"><span>Demander un devis</span><span>Nos réalisations</span></div>
    </div>
    <div class="pv-services">${services.map((s) => `<div class="pv-service">${esc(s)}</div>`).join("")}</div>
    <div class="pv-footer"><span>🕒 ${esc(d.hours)}</span><span>📍 ${esc(d.city)}</span><span>★★★★★ 4,9 sur Google</span></div>`;
}

// ---------- Modale & notifications ----------
function openModal(html) {
  $("#modal-content").innerHTML = html;
  $("#modal").hidden = false;
}
function closeModal() { $("#modal").hidden = true; }

const MODALS = {
  cart: () => cartHTML(),
  request: () => `
    <h3>Demander un modèle</h3>
    <p>Dis-nous ton métier ou ta niche, on ajoute les modèles les plus demandés chaque semaine.</p>
    <form data-fake="Merci ! Ta demande est bien envoyée">
      <input placeholder="Ton métier / ta niche" required />
      <input type="email" placeholder="Ton email" required />
      <textarea rows="3" placeholder="Ce que tu aimerais voir (optionnel)"></textarea>
      <button class="btn btn-primary">Envoyer</button>
    </form>`,
};

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

// ---------- Événements communs à toutes les pages ----------
document.addEventListener("click", (e) => {
  const el = e.target.closest("button, a");
  if (!el) return;
  const d = el.dataset;

  if (d.add) { addProductToCart(findProduct(d.add)); closeModal(); }
  if (d.open === "login") { e.preventDefault(); location.href = "compte.html"; return; }
  if (d.open) { e.preventDefault(); openModal(MODALS[d.open]()); }
  if (d.remove) { cart = cart.filter((c) => c.id !== d.remove); saveCart(); openModal(cartHTML()); }
  if (d.checkout !== undefined) checkout(el);
  if (el.classList.contains("modal-close")) closeModal();

  if (el.classList.contains("faq-q")) {
    const item = el.parentElement;
    const ans = item.querySelector(".faq-a");
    item.classList.toggle("open");
    ans.style.maxHeight = item.classList.contains("open") ? ans.scrollHeight + "px" : 0;
  }
});

document.addEventListener("submit", (e) => {
  const form = e.target;
  if (form.dataset.fake) { e.preventDefault(); closeModal(); toast(form.dataset.fake); }
  if (form.id === "newsletter") { e.preventDefault(); form.reset(); toast("Inscription confirmée ✦"); }
});

// ---------- Informations légales (LEGAL dans data.js) ----------
// <span data-legal="siret"></span> affiche la valeur, ou un repère « à compléter ».
const LEGAL_LABELS = { owner: "Nom ou raison sociale", status: "Statut juridique", siret: "SIRET", address: "Adresse", email: "E-mail de contact", phone: "Téléphone", publisher: "Directeur de la publication", mediator: "Médiateur de la consommation", mediatorUrl: "Site du médiateur" };
function fillLegal() {
  if (typeof LEGAL === "undefined") return;
  $$("[data-legal]").forEach((el) => {
    const k = el.dataset.legal;
    if (k === "vat") {
      el.textContent = LEGAL.vat ? "N° de TVA intracommunautaire : " + LEGAL.vat : "TVA non applicable, art. 293 B du CGI.";
      return;
    }
    if (k === "pricenote") {
      el.textContent = LEGAL.vat ? "Prix TTC." : "Prix nets, TVA non applicable (art. 293 B du CGI).";
      return;
    }
    const v = LEGAL[k];
    if (!v) { el.innerHTML = `<mark class="todo">${esc(LEGAL_LABELS[k] || k)} à compléter</mark>`; return; }
    if (k === "email") el.innerHTML = `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
    else if (k === "mediatorUrl") el.innerHTML = `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>`;
    else el.textContent = v;
  });
}

document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
document.addEventListener("DOMContentLoaded", () => {
  $("#modal")?.addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  const n = $("#cart-count");
  if (n) n.textContent = cart.length;
  fillLegal();
});
