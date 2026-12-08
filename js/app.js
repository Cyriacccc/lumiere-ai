// ===== Lumière.AI — page d'accueil =====
// Le panier, les fenêtres, les cartes produit et l'aperçu sont dans common.js

const state = {
  audience: getAudience(), // "pro" (freelance/agence/étudiant) ou "artisan"
  type: "kit",             // onglet actif : kit | app | bloc
  cat: "Tout",             // catégorie filtrée
  sort: "featured",
  offer: "pro",            // formule artisan choisie
};

// ---------- Textes qui changent selon le profil ----------
const HERO = {
  pro: {
    sub: "Des kits de sites complets et des apps prêtes à revendre. Achète, adapte en une après-midi, facture ton client. Pour freelances, agences et étudiants.",
    ctas: `<a href="#collection" class="btn btn-primary">Parcourir les kits</a><a href="#tarifs" class="btn btn-ghost">Voir les tarifs</a>`,
    collection: "Des sites finis, à adapter et à revendre à tes clients. Aperçu en direct avant d'acheter.",
  },
  artisan: {
    sub: "Plombier, boulanger, coiffeur, fleuriste… Choisis un modèle, entre tes infos, et ton site professionnel est en ligne sous 48 h. Sans coder.",
    ctas: `<a href="#artisans" class="btn btn-primary">Créer mon site maintenant</a><a href="#collection" class="btn btn-ghost">Voir les modèles</a>`,
    collection: "Les modèles disponibles pour ton métier. Clique sur « Utiliser » pour le remplir avec tes infos.",
  },
};

function setAudience(a) {
  state.audience = a;
  storeAudience(a);
  state.cat = "Tout";
  if (a === "artisan" && state.type === "bloc") state.type = "kit";
  $$(".switch-btn").forEach((b) => b.classList.toggle("active", b.dataset.audience === a));
  $("#hero-sub").textContent = HERO[a].sub;
  $("#hero-ctas").innerHTML = HERO[a].ctas;
  $("#collection-sub").textContent = HERO[a].collection;
  // Les artisans n'ont pas besoin des blocs (c'est un outil de pro)
  $('[data-type="bloc"]').style.display = a === "artisan" ? "none" : "";
  renderCollection();
  renderSteps();
  renderPricing();
}

// ---------- Collection ----------
function renderCollection() {
  const all = PRODUCTS.filter((p) => state.audience === "pro" || p.artisan);

  $$("#type-tabs .tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.type === state.type);
    t.querySelector("span").textContent = all.filter((p) => p.type === t.dataset.type).length;
  });

  const ofType = all.filter((p) => p.type === state.type);
  const cats = ["Tout", ...new Set(ofType.map((p) => p.cat))];
  $("#chips").innerHTML = cats
    .map((c) => `<button class="chip ${c === state.cat ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
    .join("");

  const sorters = {
    featured: (a, b) => a.featured - b.featured,
    loved: (a, b) => b.loved - a.loved,
    new: (a, b) => b.added - a.added,
    price: (a, b) => a.price - b.price,
  };
  const list = ofType.filter((p) => state.cat === "Tout" || p.cat === state.cat).sort(sorters[state.sort]);
  $("#grid").innerHTML = list.map((p) => cardHTML(p, state.audience)).join("");
}

// ---------- Constructeur artisan ----------
function renderBuilderOptions() {
  const kits = PRODUCTS.filter((p) => p.type === "kit" && p.artisan);
  $("#b-kit").innerHTML = kits.map((k) => `<option value="${k.id}">${k.name} — ${k.cat}</option>`).join("");
  $("#b-kit").value = "siphon";
  renderOffers();
}

function renderOffers() {
  $("#offer-options").innerHTML = ARTISAN_OFFERS.map((o) => `
    <div class="offer ${o.id === state.offer ? "active" : ""}" data-offer="${o.id}">
      <span>${o.name}<small>${o.note}</small></span>
      <b>${o.price} € <small>+ ${o.monthly} €/mois</small></b>
    </div>`).join("");
}

const builderData = () => Object.fromEntries(new FormData($("#builder-form")).entries());

function updatePreview() {
  const d = builderData();
  const kit = findProduct(d.kit);
  const pv = $("#preview");
  pv.className = "preview theme-" + (kit?.theme || "dark");
  pv.style.setProperty("--c", d.color);
  pv.innerHTML = previewHTML(d);
  $("#p-url").textContent = slug(d.name) + ".fr";
}

function useKit(id) {
  if (state.audience !== "artisan") setAudience("artisan");
  $("#b-kit").value = id;
  updatePreview();
  $("#artisans").scrollIntoView();
}

// ---------- Étapes, tarifs, FAQ ----------
function renderSteps() {
  const s = STEPS[state.audience];
  $("#steps-title").textContent = s.title;
  $("#steps").innerHTML = s.items.map(([t, d], i) => `
    <div class="step"><div class="step-num">0${i + 1}</div><h3>${t}</h3><p>${d}</p></div>`).join("");
}

function renderPricing() {
  const p = PRICING[state.audience];
  $("#pricing-title").textContent = p.title;
  $("#pricing-sub").textContent = p.sub;
  $("#pricing").innerHTML = p.plans.map((pl) => `
    <div class="plan ${pl.featured ? "featured" : ""}">
      ${pl.featured ? `<span class="plan-flag">Le plus choisi</span>` : ""}
      <h3>${pl.name}</h3>
      <div class="plan-price">${pl.price} <small>${pl.per}</small></div>
      <ul>${pl.items.map((i) => `<li>${i}</li>`).join("")}</ul>
      ${pl.note ? `<span class="plan-note">${pl.note}</span>` : ""}
      <button class="btn ${pl.featured ? "btn-primary" : "btn-ghost"} btn-block" data-plan="${pl.action}">${pl.cta}</button>
    </div>`).join("");
}

function renderFAQ() {
  $("#faq-list").innerHTML = FAQ.map(([q, a]) => `
    <div class="faq-item"><button class="faq-q">${q}</button><div class="faq-a"><p>${a}</p></div></div>`).join("");
}

// ---------- Événements propres à l'accueil ----------
document.addEventListener("click", (e) => {
  const el = e.target.closest("button, a, .offer");
  if (!el) return;
  const d = el.dataset;

  if (d.audience) setAudience(d.audience);
  if (d.type) { state.type = d.type; state.cat = "Tout"; renderCollection(); }
  if (d.cat) { state.cat = d.cat; renderCollection(); }
  if (d.use) useKit(d.use);

  if (d.addon) {
    const p = findProduct(d.addon);
    addToCart({ id: "addon-" + p.id, name: p.name + " (option)", price: 0, monthly: 10, detail: "Ajoutée à ton forfait mensuel" });
  }

  if (d.offer) { state.offer = d.offer; renderOffers(); }

  if (d.plan) {
    const [kind, a, b] = d.plan.split(":");
    if (kind === "collection") $("#collection").scrollIntoView();
    if (kind === "plan") addToCart({ id: "plan-" + a, name: "Accès " + a, price: Number(b), detail: "Tous les kits et apps" });
    if (kind === "builder") { state.offer = a; renderOffers(); $("#artisans").scrollIntoView(); }
  }
});

document.addEventListener("cart:change", renderCollection);
document.addEventListener("auth:change", renderCollection); // affiche « Dans ton compte ✓ »
$("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderCollection(); });
$("#builder-form").addEventListener("input", updatePreview);
$("#builder-form").addEventListener("submit", (e) => e.preventDefault());

$("#order-site").addEventListener("click", () => {
  const d = builderData();
  const offer = ARTISAN_OFFERS.find((o) => o.id === state.offer);
  const kit = findProduct(d.kit);
  addToCart({
    id: "site-" + slug(d.name),
    name: `Site ${d.name} (${offer.name})`,
    price: offer.price,
    monthly: offer.monthly,
    offer: offer.id,
    kit: kit.id,
    detail: `Modèle ${kit.name} · puis ${offer.monthly} €/mois`,
    infos: d, // les infos de l'artisan : elles sont envoyées à Stripe avec le paiement
  });
  openModal(cartHTML());
});

// ---------- Démarrage ----------
renderBuilderOptions();
renderFAQ();
setAudience(state.audience);
updatePreview();

// Arrivée depuis une page produit avec « Utiliser ce modèle » : index.html?kit=aube#artisans
const params = new URLSearchParams(location.search);
const fromKit = params.get("kit");
if (fromKit && findProduct(fromKit)) useKit(fromKit);

// Retour depuis la page compte après connexion : on rouvre le panier pour payer
if (params.get("panier")) {
  history.replaceState(null, "", "index.html");
  openModal(cartHTML());
}

// Retour depuis Stripe après avoir cliqué sur « Retour » : on rouvre le panier
if (params.get("paiement") === "annule") {
  history.replaceState(null, "", "index.html");
  openModal(cartHTML());
  toast("Paiement annulé, ton panier est toujours là");
}
