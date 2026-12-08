// ===== Lumière.AI — données du catalogue =====
// Pour ajouter un produit, copie une ligne et change les valeurs.
// type : "kit" | "app" | "bloc"
// price : prix pour les pros (0 = gratuit avec un compte)
// artisan : true si l'artisan peut commander ce modèle en site clé en main
// theme : style de l'aperçu artisan ("dark" | "light" | "bold")
// file : (optionnel) chemin du zip dans Supabase, ex. "aube/aube-v1.0.zip"
//        → ajouté avec : npm run kit:upload -- aube chemin/vers/aube-v1.0.zip
//        Sans « file », le bouton affiche « Bientôt disponible ».
// demo : (optionnel) adresse de la démo en ligne du kit, ex. "https://aube-demo.vercel.app"

const PRODUCTS = [
  // --- KITS (sites complets) ---
  { id: "aube",     type: "kit", img: "assets/kits/aube.jpg", file: "aube/aube-v1.0.zip", name: "Aube",     cat: "Restaurants",   icon: "🍽️", colors: ["#7a2e1f", "#f2a65a"], price: 49, loved: 98, added: 12, featured: 1, artisan: true, theme: "dark",  desc: "La vapeur monte du plat au fil du scroll, le menu s'ouvre comme une carte." },
  { id: "fournil",  type: "kit", img: "assets/kits/fournil.jpg", name: "Fournil",  cat: "Boulangeries",  icon: "🥖", colors: ["#8a5a2b", "#f6d199"], price: 0,  loved: 91, added: 3,  featured: 2, artisan: true, theme: "light", desc: "Une baguette dorée sort du four, horaires et commande en ligne intégrés." },
  { id: "siphon",   type: "kit", img: "assets/kits/siphon.jpg", name: "Siphon",   cat: "Artisans BTP",  icon: "🔧", colors: ["#123b5e", "#4fb3ff"], price: 49, loved: 87, added: 20, featured: 3, artisan: true, theme: "bold",  desc: "Pour plombiers et chauffagistes : urgence 24/7, zone d'intervention, devis." },
  { id: "copeau",   type: "kit", img: "assets/kits/copeau.jpg", name: "Copeau",   cat: "Artisans BTP",  icon: "🪚", colors: ["#4a3420", "#d9a46b"], price: 49, loved: 79, added: 18, featured: 6, artisan: true, theme: "light", desc: "Menuisiers et ébénistes : le bois se dessine, galerie de réalisations." },
  { id: "volt",     type: "kit", img: "assets/kits/volt.jpg", name: "Volt",     cat: "Artisans BTP",  icon: "⚡", colors: ["#1b1b3a", "#ffe14d"], price: 49, loved: 74, added: 22, featured: 8, artisan: true, theme: "bold",  desc: "Électriciens : un circuit s'allume au scroll, certifications mises en avant." },
  { id: "ciseau",   type: "kit", img: "assets/kits/ciseau.jpg", name: "Ciseau",   cat: "Beauté",        icon: "✂️", colors: ["#3b1f33", "#f4a7c3"], price: 49, loved: 89, added: 9,  featured: 4, artisan: true, theme: "dark",  desc: "Salons de coiffure et barbiers, avec prise de rendez-vous en ligne." },
  { id: "petale",   type: "kit", img: "assets/kits/petale.jpg", name: "Pétale",   cat: "Fleuristes",    icon: "🌷", colors: ["#2f4a2a", "#f7b2a5"], price: 0,  loved: 95, added: 1,  featured: 5, artisan: true, theme: "light", desc: "Un bouquet s'ouvre en trois temps pendant que l'on fait défiler la page." },
  { id: "galet",    type: "kit", img: "assets/kits/galet.jpg", name: "Galet",    cat: "Artisans BTP",  icon: "🌿", colors: ["#1f3a2c", "#9bd88f"], price: 49, loved: 70, added: 24, featured: 9, artisan: true, theme: "light", desc: "Paysagistes : avant / après des jardins, entretien à l'année." },
  { id: "atelier",  type: "kit", img: "assets/kits/atelier.jpg", name: "Atelier",  cat: "Agences",       icon: "🎨", colors: ["#141414", "#ff6a3d"], price: 49, loved: 93, added: 25, featured: 7, artisan: false, theme: "bold", desc: "Le site d'agence qui vend tes propres services : cas clients, process, contact." },
  { id: "prisme",   type: "kit", img: "assets/kits/prisme.jpg", name: "Prisme",   cat: "SaaS & apps",   icon: "🔷", colors: ["#16163a", "#8b7bff"], price: 49, loved: 85, added: 26, featured: 10, artisan: false, theme: "dark", desc: "Landing SaaS : un prisme 3D décompose les fonctionnalités en couleurs." },
  { id: "seuil",    type: "kit", img: "assets/kits/seuil.jpg", name: "Seuil",    cat: "Immobilier",    icon: "🏡", colors: ["#2b2b2b", "#e8cfa0"], price: 49, loved: 77, added: 15, featured: 11, artisan: true, theme: "light", desc: "Agences immobilières : biens filtrables, visite virtuelle, estimation." },
  { id: "lueur",    type: "kit", img: "assets/kits/lueur.jpg", name: "Lueur",    cat: "Photographes",  icon: "📷", colors: ["#0f0f12", "#c9c2b6"], price: 49, loved: 82, added: 27, featured: 12, artisan: true, theme: "dark", desc: "Portfolio photo plein écran, la lumière balaie chaque image." },

  // --- APPS (outils prêts à brancher) ---
  { id: "agenda",   type: "app", img: "assets/apps/agenda.jpg", name: "Agenda RDV",       cat: "Réservation", icon: "📅", colors: ["#1d2b4a", "#6fb1ff"], price: 69, loved: 90, added: 30, featured: 1, artisan: true, desc: "Prise de rendez-vous en ligne, rappels SMS et email, synchronisation Google Agenda." },
  { id: "devis",    type: "app", img: "assets/apps/devis.jpg", name: "Devis Express",    cat: "Gestion",     icon: "🧾", colors: ["#2a2a12", "#e8d65a"], price: 69, loved: 88, added: 28, featured: 2, artisan: true, desc: "Formulaire intelligent qui calcule une estimation et envoie le devis en PDF." },
  { id: "carte",    type: "app", img: "assets/apps/carte.jpg", name: "Carte & Commande", cat: "Restauration",icon: "📱", colors: ["#3a1a12", "#ff8a5c"], price: 59, loved: 84, added: 21, featured: 3, artisan: true, desc: "Menu QR code, click & collect et paiement à table." },
  { id: "fidelite", type: "app", img: "assets/apps/fidelite.jpg", name: "Fidélité",         cat: "Marketing",   icon: "🎁", colors: ["#2d1238", "#d58cff"], price: 49, loved: 72, added: 19, featured: 4, artisan: true, desc: "Carte de fidélité digitale dans le téléphone de tes clients." },
  { id: "avis",     type: "app", img: "assets/apps/avis.jpg", name: "Avis Clients",     cat: "Marketing",   icon: "⭐", colors: ["#3a2c0c", "#ffcf4d"], price: 39, loved: 80, added: 16, featured: 5, artisan: true, desc: "Collecte les avis après chaque prestation et affiche-les sur le site." },

  // --- BLOCS (une section à glisser dans un site) ---
  { id: "avantapres", type: "bloc", img: "assets/blocs/avantapres.jpg", name: "Avant / Après",       cat: "Révélations", icon: "↔️", colors: ["#222", "#888"],    price: 0,  loved: 86, added: 10, featured: 1, artisan: false, desc: "Un curseur glisse entre la photo avant et la photo après travaux." },
  { id: "simu",       type: "bloc", img: "assets/blocs/simu.jpg", name: "Simulateur de prix",  cat: "Estimateurs", icon: "🧮", colors: ["#13283a", "#4fc3c7"], price: 0, loved: 78, added: 11, featured: 2, artisan: false, desc: "Le visiteur règle surface et options, le prix s'affiche en direct." },
  { id: "zone",       type: "bloc", img: "assets/blocs/zone.jpg", name: "Zone d'intervention", cat: "Cartes",      icon: "🗺️", colors: ["#1c2e1c", "#7fd17f"], price: 19, loved: 69, added: 13, featured: 3, artisan: false, desc: "Carte animée des communes desservies, avec vérification du code postal." },
  { id: "horaires",   type: "bloc", img: "assets/blocs/horaires.jpg", name: "Ouvert maintenant",   cat: "Infos",       icon: "🕒", colors: ["#2b1e0e", "#f5b942"], price: 19, loved: 66, added: 14, featured: 4, artisan: false, desc: "Indique en temps réel si la boutique est ouverte ou fermée." },
];

// Offres pour les artisans (site clé en main avec leurs infos)
const ARTISAN_OFFERS = [
  { id: "essentiel", name: "Essentiel",  price: 290, monthly: 15, note: "Site 1 page, domaine + hébergement" },
  { id: "pro",       name: "Pro",        price: 490, monthly: 25, note: "Multi-pages + 1 app au choix (RDV ou devis)" },
  { id: "premium",   name: "Premium",    price: 890, monthly: 39, note: "Tout Pro + photos pro, SEO local, 3 apps" },
];

// Tarifs affichés selon le profil choisi
const PRICING = {
  pro: {
    title: "Un kit, ou tous les kits",
    sub: "Achète au besoin, ou débloque toute la collection et revends autant de sites que tu veux.",
    plans: [
      { name: "Kit à l'unité", price: "49 €", per: "une fois", items: ["Un kit complet + code source", "Prompt IA d'adaptation", "Guide de thème", "Licence clients illimités", "Accès à vie à ce kit"], cta: "Choisir un kit", action: "collection", note: "Idéal pour un premier client" },
      { name: "Annuel", price: "99 €", per: "/ an", items: ["Tous les kits et toutes les apps", "Un nouveau kit chaque semaine", "Tous les blocs", "Toutes les mises à jour des kits", "Accès tant que l'abonnement est actif"], cta: "Démarrer l'annuel", action: "plan:Annuel:99", note: "Rentable dès le 3e kit", featured: true },
      { name: "À vie", price: "279 €", per: "une fois", items: ["Tout ce qui est dans l'annuel", "Tous les futurs kits et apps", "Accès pour toujours", "Support prioritaire", "Accès anticipé aux nouveautés"], cta: "Acheter l'accès à vie", action: "plan:À vie:279", note: "Rentable dès le 6e kit" },
    ],
  },
  artisan: {
    title: "Ton site, prêt à l'emploi",
    sub: "Un prix unique pour la création, puis un petit forfait mensuel pour l'hébergement, le domaine et la maintenance.",
    plans: ARTISAN_OFFERS.map((o, i) => ({
      name: o.name,
      price: o.price + " €",
      per: "+ " + o.monthly + " €/mois",
      items: [
        o.note,
        "Ton site avec tes infos, en ligne sous 48 h",
        "Modifications illimitées pendant 30 jours",
        i > 0 ? "Fiche Google optimisée" : "Formulaire de contact",
        i > 1 ? "Séance photo professionnelle" : "Adapté au mobile",
      ],
      cta: "Créer mon site",
      action: "builder:" + o.id,
      note: i === 1 ? "Le choix de la plupart des artisans" : "",
      featured: i === 1,
    })),
  },
};

// Étapes « comment ça marche » selon le profil
const STEPS = {
  pro: {
    title: "Aperçu, achat, livraison",
    items: [
      ["Prévisualise en direct", "Chaque kit a une démo en ligne : tu sais exactement ce que tu achètes."],
      ["Achète", "À l'unité à 49 € ou toute la collection avec l'annuel. Paiement par carte en 30 secondes."],
      ["Télécharge", "Le zip apparaît dans ton compte, avec le code, le prompt IA et le guide de thème."],
      ["Livre ton client", "Adapte le kit, mets-le en ligne et facture ton client. Projets illimités."],
    ],
  },
  artisan: {
    title: "Ton site en 4 étapes, sans coder",
    items: [
      ["Choisis ton modèle", "Prends le design qui correspond à ton métier dans la collection."],
      ["Remplis tes infos", "Nom, services, téléphone, horaires, couleur : l'aperçu se met à jour en direct."],
      ["Valide et paie", "Choisis ta formule. On vérifie tout et on t'appelle si besoin."],
      ["En ligne sous 48 h", "Ton site est publié sur ton propre nom de domaine. Tu reçois les accès."],
    ],
  },
};

const FAQ = [
  ["Quelle différence entre l'offre pro et l'offre artisan ?", "Les freelances, agences et étudiants achètent les kits pour créer et revendre des sites à leurs clients. Les artisans, eux, commandent directement leur propre site : ils remplissent leurs infos et nous livrons le site en ligne, sans rien à faire."],
  ["Est-ce que je peux revendre les sites que je fais avec un kit ?", "Oui, c'est fait pour ça. Tu peux créer et vendre un nombre illimité de sites clients. Ce que tu ne peux pas faire, c'est revendre ou partager le kit brut lui-même comme template."],
  ["Je suis étudiant, c'est fait pour moi ?", "Oui. Un kit te permet de proposer un site professionnel à un commerçant dès ton premier client, sans partir de zéro. Le prompt IA inclus t'aide à l'adapter même si tu débutes."],
  ["Faut-il savoir coder ?", "Pour les pros, des bases suffisent : le prompt d'adaptation fonctionne avec Claude, Cursor, Lovable ou Bolt. Pour les artisans, aucune compétence : on s'occupe de tout."],
  ["Qu'est-ce qu'une app ?", "Un outil prêt à brancher sur un site : prise de rendez-vous, devis, menu QR, fidélité, avis. Les pros peuvent les revendre à leurs clients, les artisans peuvent les ajouter à leur formule."],
  ["Qu'est-ce qu'un bloc ?", "Une seule section (avant/après, simulateur de prix, carte…) que l'on glisse dans n'importe quel site. Plusieurs sont gratuits avec un compte."],
  ["Le site artisan m'appartient-il ?", "Oui. Le forfait mensuel couvre l'hébergement, le domaine et la maintenance. Si tu pars, on te remet tous les fichiers."],
  ["Puis-je être remboursé ?", "Pour un kit : remboursement sous 14 jours tant que rien n'a été téléchargé. Pour un site artisan : remboursement intégral si tu annules avant la mise en ligne."],
];

// ===== Informations légales =====
// Utilisées par les pages CGV, mentions légales et confidentialité.
// Remplis chaque ligne : tant qu'une valeur est vide, la page affiche
// un repère jaune « à compléter ».
const LEGAL = {
  owner: "Cyriac Dupouey", // Nom et prénom (ou raison sociale si société)
  status: "Entrepreneur individuel (micro-entreprise)",
  siret: "",       // 14 chiffres — à ajouter dès l'immatriculation
  address: "6 rue Bontemps, 33400 Talence", // Adresse postale complète (celle déclarée au RNE)
  email: "cyriacd35@gmail.com", // E-mail de contact public
  phone: "07 83 93 98 93",
  vat: "",         // N° de TVA intracommunautaire. Vide = franchise de TVA (art. 293 B du CGI)
  publisher: "Cyriac Dupouey", // Directeur de la publication
  mediator: "",    // Médiateur de la consommation (obligatoire), ex. "CM2C, 49 rue de Ponthieu, 75008 Paris"
  mediatorUrl: "", // Site du médiateur, ex. "https://www.cm2c.net"
  host: "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com)",
  updated: "8 décembre 2026",
};
