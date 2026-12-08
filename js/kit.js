// ===== Lumière.AI — page produit (kit.html?id=...) =====
// Une seule page pour tous les produits : elle lit l'id dans l'adresse
// et va chercher le produit dans data.js.

const p = findProduct(new URLSearchParams(location.search).get("id"));
let audience = getAudience();
if (p && p.type === "bloc") audience = "pro"; // les blocs sont réservés aux pros
if (p && !p.artisan) audience = "pro";       // produit non proposé aux artisans

// Exemples d'infos pour l'aperçu de chaque kit (modifiables)
const DEMO = {
  aube:    { name: "Maison Aube", job: "Restaurant bistronomique", services: "Menu du jour\nRéservation en ligne\nPrivatisation" },
  fournil: { name: "Le Fournil d'Anna", job: "Boulangerie artisanale", services: "Pains au levain\nViennoiseries pur beurre\nCommande la veille" },
  siphon:  { name: "Dupont Plomberie", job: "Plombier chauffagiste", services: "Dépannage 7j/7\nInstallation de chaudière\nRénovation de salle de bain" },
  copeau:  { name: "Atelier Copeau", job: "Menuisier ébéniste", services: "Cuisines sur mesure\nEscaliers en bois\nRestauration de meubles" },
  volt:    { name: "Volt Électricité", job: "Électricien", services: "Mise aux normes\nBornes de recharge\nDomotique" },
  ciseau:  { name: "Salon Ciseau", job: "Coiffeur barbier", services: "Coupe & brushing\nBarbe à l'ancienne\nColoration" },
  petale:  { name: "Pétale & Tige", job: "Fleuriste", services: "Bouquets du jour\nMariages\nLivraison en ville" },
  galet:   { name: "Galet Paysage", job: "Paysagiste", services: "Création de jardins\nEntretien à l'année\nTerrasses en bois" },
  atelier: { name: "Studio Atelier", job: "Agence créative", services: "Identité visuelle\nSites web\nCampagnes social media" },
  prisme:  { name: "Prisme", job: "Logiciel SaaS", services: "Tableaux de bord\nAutomatisations\nIntégrations" },
  seuil:   { name: "Seuil Immobilier", job: "Agence immobilière", services: "Achat & vente\nEstimation gratuite\nGestion locative" },
  lueur:   { name: "Lueur Photo", job: "Photographe", services: "Portraits\nMariages\nShootings produits" },
};

const FEATURES = {
  kit: {
    title: "Ce qu'il y a dans le site",
    items: [
      ["✦", "Hero animé", "Une ouverture qui accroche dès la première seconde."],
      ["▦", "Services & tarifs", "Sections prêtes pour présenter l'offre du client."],
      ["◐", "Galerie", "Réalisations ou produits, en plein écran."],
      ["★", "Avis clients", "Les avis Google mis en valeur."],
      ["✉", "Contact & devis", "Formulaire, carte, horaires, bouton d'appel."],
      ["▯", "100 % mobile", "Pensé d'abord pour le téléphone."],
    ],
  },
  app: {
    title: "Ce que fait l'app",
    items: [
      ["⚡", "Installation en 2 minutes", "Un bout de code à coller dans le site."],
      ["▤", "Tableau de bord", "Tout gérer depuis un espace simple."],
      ["✉", "Notifications", "Emails et SMS envoyés automatiquement."],
      ["◐", "Aux couleurs du site", "Logo, couleurs et textes personnalisables."],
      ["🔒", "Conforme RGPD", "Données hébergées en Europe."],
      ["⇄", "Compatible partout", "HTML, WordPress, Webflow, Wix, Shopify."],
    ],
  },
  bloc: {
    title: "Ce que contient le bloc",
    items: [
      ["▢", "Un seul fichier", "HTML, CSS et JS réunis, rien à installer."],
      ["⇄", "Copier-coller", "Fonctionne dans n'importe quel site."],
      ["◐", "Variables de couleur", "Change le style en deux lignes."],
      ["▯", "Responsive", "Parfait sur mobile, tablette et ordinateur."],
    ],
  },
};

// Petits chiffres stables calculés à partir de l'id (version, nb de fichiers…)
const seed = p ? [...p.id].reduce((s, c) => s + c.charCodeAt(0), 0) : 0;

function render() {
  const root = $("#product");
  if (!p) {
    document.title = "Produit introuvable — Lumière.AI";
    root.innerHTML = `
      <section class="section"><div class="container center">
        <h2>Ce produit n'existe pas</h2>
        <p class="muted">Le lien est peut-être incorrect.</p><br />
        <a href="index.html#collection" class="btn btn-primary">Retour à la collection</a>
      </div></section>`;
    return;
  }

  document.title = `${p.name} — ${p.cat} · Lumière.AI`;
  const isArtisan = audience === "artisan";
  const f = FEATURES[p.type];
  const files = p.type === "bloc" ? 1 : 40 + (seed % 60);
  const size = p.type === "bloc" ? (0.1 + (seed % 9) / 20).toFixed(2) : (1 + (seed % 30) / 10).toFixed(1);
  const daysAgo = Math.max(1, 31 - p.added);

  root.innerHTML = `
  <div class="container crumbs">
    <a href="index.html#collection">Collection</a> <span>/</span>
    <a href="index.html#collection">${TYPE_LABEL[p.type]}</a> <span>/</span>
    <b>${esc(p.name)}</b>
  </div>

  <!-- En-tête produit -->
  <section class="container product-hero">
    <div class="product-visual" style="background: linear-gradient(135deg, ${p.colors[0]}, #0d0b10);">
      ${p.img ? `<img src="${p.img}" alt="${esc(p.name)} — ${esc(p.cat)}" />` : ""}
      <span class="product-icon">${p.icon}</span>
    </div>

    <div class="product-info">
      <div class="card-meta"><span>${esc(p.cat)}</span><span>${productCode(p)} · ♥ ${p.loved}</span></div>
      <h1>${esc(p.name)}</h1>
      <p class="product-desc">${esc(p.desc)}</p>
      ${p.demo ? `<a class="btn btn-ghost" href="${esc(p.demo)}" target="_blank" rel="noopener">Voir la démo en direct ↗</a>` : ""}

      ${p.artisan && p.type !== "bloc" ? `
      <div class="who">
        <button class="${!isArtisan ? "active" : ""}" data-who="pro">Je crée pour des clients</button>
        <button class="${isArtisan ? "active" : ""}" data-who="artisan">Je suis artisan</button>
      </div>` : ""}

      <div class="buy-box">${isArtisan ? buyArtisan() : buyPro()}</div>

      <ul class="facts">
        <li><span>Version</span><b>v1.${seed % 5}</b></li>
        <li><span>Fichiers</span><b>${files}</b></li>
        <li><span>Taille</span><b>${size} Mo</b></li>
        <li><span>Mis à jour</span><b>il y a ${daysAgo} jour${daysAgo > 1 ? "s" : ""}</b></li>
      </ul>
    </div>
  </section>

  ${p.type === "kit" ? `
  <!-- Aperçu en direct -->
  <section class="section section-alt">
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">Aperçu en direct</span>
        <h2>Essaie-le avec ton nom</h2>
        <p>Change le nom et la couleur : l'aperçu se met à jour tout de suite.</p>
      </div>
      <div class="try-bar">
        <input id="try-name" value="${esc(DEMO[p.id]?.name || p.name)}" aria-label="Nom" />
        <input id="try-color" type="color" value="${p.colors[1]}" aria-label="Couleur" />
      </div>
      <div class="browser product-browser">
        <div class="browser-bar"><i></i><i></i><i></i><span id="try-url"></span></div>
        <div class="preview theme-${p.theme || "dark"}" id="try-preview"></div>
      </div>
    </div>
  </section>` : ""}

  <!-- Fonctionnalités -->
  <section class="section">
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">Inclus</span>
        <h2>${f.title}</h2>
      </div>
      <div class="features">
        ${f.items.map(([i, t, d]) => `<div class="feature"><span>${i}</span><h3>${t}</h3><p>${d}</p></div>`).join("")}
      </div>
    </div>
  </section>

  ${!isArtisan ? `
  <!-- Contenu du téléchargement -->
  <section class="section section-alt">
    <div class="container two-col">
      <div>
        <span class="eyebrow">Ce que tu télécharges</span>
        <h2>${p.type === "bloc" ? "Un fichier, prêt à coller" : "Un zip complet, prêt à livrer"}</h2>
        <p>Après le paiement, le fichier apparaît dans ton compte. Tu peux le télécharger autant de fois que tu veux.</p>
        <ul class="checks">
          <li><b>Code source complet</b>, commenté en français</li>
          ${p.type !== "bloc" ? `<li><b>ADAPTER.md</b> : le prompt IA pour l'adapter à ton client</li>
          <li><b>THEME.md</b> : couleurs et polices en un seul endroit</li>` : ""}
          <li><b>Licence</b> : projets clients illimités</li>
        </ul>
      </div>
      <pre class="tree">${treeHTML(files, size)}</pre>
    </div>
  </section>` : ""}

  ${p.artisan && p.type === "kit" && !isArtisan ? `
  <section class="container">
    <div class="artisan-banner">
      <div><b>Ce modèle est aussi proposé clé en main aux artisans</b>
      <p>Tes clients artisans peuvent aussi le commander directement sur Lumière.AI. Toi, tu achètes le kit pour le revendre.</p></div>
      <button class="btn btn-ghost" data-who="artisan">Voir l'offre artisan</button>
    </div>
  </section>` : ""}

  <!-- Similaires -->
  <section class="section">
    <div class="container">
      <div class="section-head"><span class="eyebrow">Tu aimeras aussi</span><h2>Dans le même style</h2></div>
      <div class="grid" id="similar">${similar().map((s) => cardHTML(s, isArtisan ? "artisan" : "pro")).join("")}</div>
    </div>
  </section>`;

  if (p.type === "kit") updateTry();
}

function buyPro() {
  if (owns(p.id)) {
    return `
    <div class="buy-price">✓ <small>Tu possèdes ${p.type === "app" ? "cette app" : "ce " + p.type}</small></div>
    <a class="btn btn-owned btn-block" href="compte.html">Voir dans mon compte</a>
    <p class="fine">Licence projets clients illimités${hasAllAccess() && !owned.has(p.id) ? " · inclus dans ton accès" : ""}</p>`;
  }
  const already = inCart(p.id);
  return `
    <div class="buy-price">${euro(p.price)} <small>${p.price ? "paiement unique" : "avec un compte gratuit"}</small></div>
    <button class="btn btn-primary btn-block" data-add="${p.id}">${already ? "Dans le panier ✓" : p.price ? "Ajouter au panier" : "Obtenir gratuitement"}</button>
    <a href="index.html#tarifs" class="buy-alt">Ou inclus dans l'accès Annuel · 99 €/an →</a>
    <p class="fine">Licence projets clients illimités · remboursé sous 14 jours si non téléchargé</p>`;
}

function buyArtisan() {
  if (p.type === "app") {
    return `
      <div class="buy-price">+ 10 € <small>/ mois sur ton forfait</small></div>
      <button class="btn btn-primary btn-block" data-addon-page="${p.id}">Ajouter à mon site</button>
      <p class="fine">Installée et configurée par nos soins. Sans engagement.</p>`;
  }
  const o = ARTISAN_OFFERS[0];
  return `
    <div class="buy-price">dès ${o.price} € <small>+ ${o.monthly} €/mois</small></div>
    <button class="btn btn-primary btn-block" data-use="${p.id}">Utiliser ce modèle pour mon site</button>
    <p class="fine">Tu remplis tes infos, on le met en ligne sous 48 h. Nom de domaine inclus.</p>`;
}

function treeHTML(files, size) {
  if (p.type === "bloc") {
    return `<span class="t-dim">${p.id}.html · ${size} Mo</span>\n${p.id}.html     <span class="t-dim">← tout est dedans</span>\nLICENCE.md`;
  }
  const v = `v1.${seed % 5}`;
  return `<span class="t-dim">${p.id}-${v}.zip · ${files} fichiers · ${size} Mo</span>
${p.id}/
├─ index.html
${p.type === "kit" ? `├─ <span class="t-acc">content.js</span>     <span class="t-dim">← tous les textes</span>\n` : ""}├─ <span class="t-acc">ADAPTER.md</span>     <span class="t-dim">← prompt IA</span>
├─ <span class="t-acc">THEME.md</span>       <span class="t-dim">← couleurs & polices</span>
├─ LICENCE.md
├─ css/
│  └─ style.css
${p.type === "app" ? `├─ js/
│  └─ widget.js
└─ dashboard/   <span class="t-dim">← espace de gestion</span>` : `├─ js/
│  ├─ main.js
│  └─ scene.js   <span class="t-dim">← la scène 3D</span>
├─ vendor/       <span class="t-dim">← Three.js</span>
└─ assets/
   ├─ poster.jpg
   └─ photos/ <span class="t-dim">(${12 + (seed % 20)})</span>`}`;
}

function similar() {
  const pool = PRODUCTS.filter((x) => x.id !== p.id && x.type === p.type && (audience === "pro" || x.artisan));
  return pool.sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat) || b.loved - a.loved).slice(0, 3);
}

function updateTry() {
  const name = $("#try-name").value || p.name;
  const demo = DEMO[p.id] || { job: p.cat, services: "Service signature\nSur rendez-vous\nDevis gratuit" };
  const pv = $("#try-preview");
  pv.style.setProperty("--c", $("#try-color").value);
  pv.innerHTML = previewHTML({ name, job: demo.job, city: "Lyon", phone: "04 72 00 00 00", tagline: p.desc, hours: "Lun–Sam · 9h–19h", services: demo.services });
  $("#try-url").textContent = slug(name) + ".fr";
}

// ---------- Événements ----------
document.addEventListener("click", (e) => {
  const el = e.target.closest("button, a");
  if (!el) return;
  const d = el.dataset;
  if (d.who) { audience = d.who; storeAudience(audience); render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (d.use) location.href = `index.html?kit=${d.use}#artisans`;
  const addon = d.addonPage || d.addon;
  if (addon) {
    const a = findProduct(addon);
    addToCart({ id: "addon-" + a.id, name: a.name + " (option)", price: 0, monthly: 10, detail: "Ajoutée à ton forfait mensuel" });
  }
});

document.addEventListener("input", (e) => { if (e.target.id === "try-name" || e.target.id === "try-color") updateTry(); });
// Quand le panier ou la connexion change, on met à jour seulement les boutons (sans effacer l'aperçu)
function refreshButtons() {
  if (!p) return;
  const isArtisan = audience === "artisan";
  $(".buy-box").innerHTML = isArtisan ? buyArtisan() : buyPro();
  $("#similar").innerHTML = similar().map((s) => cardHTML(s, isArtisan ? "artisan" : "pro")).join("");
}
document.addEventListener("cart:change", refreshButtons);
document.addEventListener("auth:change", refreshButtons);

render();
