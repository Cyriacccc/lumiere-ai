# Cahier des charges — Kits Lumière.AI

> À donner au début de **chaque nouvelle conversation** de création de kit (avec le prompt de départ de la section 11).
> Un kit = un dossier, une conversation, un zip.

---

## 1. Contexte

**Lumière.AI** vend des sites web finis (« kits ») à deux publics :

- **Les pros** (freelances, agences, étudiants) achètent le kit (49 €), l'adaptent pour leur client et revendent le site fini.
- **Les artisans** commandent directement leur propre site à partir d'un kit : ils remplissent un formulaire (nom, métier, ville, services…), et le site est livré avec leurs infos.

Un kit doit donc être :
1. **Spectaculaire** : une vraie scène 3D cinématique qui donne envie d'acheter.
2. **Facile à adapter** : tous les textes et couleurs au même endroit, adaptables en moins d'une heure.
3. **Léger et robuste** : rapide sur mobile, et il fonctionne même sans 3D.

## 2. Règle d'originalité (obligatoire)

- On s'inspire de **l'ambiance** de sites comme lumette.ai ou motionsites.ai : 3D cinématique, animations liées au scroll, typographie éditoriale, fonds sombres et lumineux.
- On ne copie **jamais** leurs designs, mises en page, modèles 3D, noms, textes ou images. Leurs kits sont vendus sous une licence qui interdit la revente.
- Chaque kit a **son propre concept 3D** (voir section 12), ses propres textes et ses propres visuels.
- Images : photos libres de droits (Unsplash, Pexels), en vérifiant la licence, ou images générées par toi. Pas d'image trouvée au hasard sur Google.

## 3. Technique

| Sujet | Règle |
|---|---|
| Langages | **HTML + CSS + JavaScript** (modules ES), **sans étape de build** : le client ouvre `index.html` et ça marche |
| 3D | **Three.js**, avec une copie locale dans `vendor/` (pas de CDN), chargée via un `importmap` |
| Modèles 3D | De préférence **construits en code** (géométries, lathe, extrusions, shaders). Sinon un `.glb` compressé (Draco ou meshopt) de **3 Mo max** |
| Animations | Liées au scroll, avec un lissage maison (lerp). Pas de librairie lourde ; GSAP toléré seulement s'il est vraiment nécessaire |
| Dépendances | Aucune autre librairie externe sans bonne raison |
| Poids total du zip | **15 Mo max** (la limite du stockage est 50 Mo) |

## 4. Performance et robustesse

- **60 images/s sur ordinateur**, au moins 30 sur un téléphone récent.
- Résolution plafonnée : `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`, et 1,5 sur mobile.
- **Rendu en pause** quand la scène 3D n'est pas visible (IntersectionObserver) ou quand l'onglet est caché.
- **Premier affichage en moins de 3 s** : le texte et la mise en page s'affichent d'abord, la 3D arrive ensuite avec un fondu.
- **Sans WebGL** : une image fixe (`assets/poster.jpg`) remplace la scène, sans erreur dans la console.
- **`prefers-reduced-motion`** : animations coupées ou très réduites, scène figée sur une belle position.
- Libérer la mémoire (geometries, materials, textures) si la scène est détruite.

## 5. Structure du dossier (et du zip)

```
<id>/                     ex : aube/
├─ index.html
├─ content.js             ← TOUS les textes du site (voir section 6)
├─ css/
│  └─ style.css           ← variables de thème en haut du fichier
├─ js/
│  ├─ main.js             ← remplit la page avec content.js
│  └─ scene.js            ← la scène 3D
├─ vendor/
│  └─ three.module.min.js (+ addons utilisés)
├─ assets/
│  ├─ poster.jpg          ← image de secours sans WebGL (1600×1000)
│  ├─ photos/             ← galerie
│  └─ models/             ← .glb éventuels
├─ README.md              ← ouvrir, modifier, mettre en ligne
├─ ADAPTER.md             ← prompt IA prêt à coller
├─ THEME.md               ← couleurs, polices, comment changer le style
├─ LICENCE.md             ← texte standard (section 9)
└─ CHANGELOG.md           ← v1.0 : première version
```

Nom du zip : **`<id>-v<version>.zip`**, par exemple `aube-v1.0.zip`. Il contient le dossier `<id>/`.

## 6. Contenu : un seul fichier `content.js`

Tous les textes passent par `content.js`. **Aucun texte n'est écrit en dur dans le HTML.** Les premiers champs correspondent **exactement** au formulaire artisan de la boutique, pour livrer un site artisan en copiant ses réponses :

```js
export const content = {
  // --- Champs du formulaire artisan (mêmes noms) ---
  name: "Maison Aube",                      // nom de l'entreprise
  job: "Restaurant bistronomique",          // métier
  city: "Lyon",                             // ville
  tagline: "Une cuisine de saison, au fil du jour.",
  services: ["Menu du jour", "Réservation en ligne", "Privatisation"],
  phone: "04 72 00 00 00",
  color: "#f2a65a",                         // couleur principale → --accent
  hours: "Mar–Sam · 12h–14h, 19h–22h30",

  // --- Champs en plus ---
  email: "bonjour@maison-aube.fr",
  address: "12 rue de la Lumière, 69002 Lyon",
  mapUrl: "",                               // lien Google Maps (optionnel)
  socials: { instagram: "", facebook: "" },
  gallery: [{ src: "assets/photos/1.jpg", alt: "Salle du restaurant" }],
  reviews: [{ author: "Camille", text: "Une adresse magique.", stars: 5 }],
  seo: { title: "", description: "" },      // vide = généré à partir de name/job/city
};
```

## 7. Sections obligatoires de la page

1. **Hero 3D** : nom, accroche, deux boutons (appeler / devis ou réserver).
2. **Services** : la liste `services`, avec une icône ou une illustration chacun.
3. **Galerie** : réalisations, produits ou lieu.
4. **Avis clients** : note et témoignages.
5. **Infos pratiques** : horaires, adresse, carte (lien), téléphone cliquable (`tel:`).
6. **Contact** : formulaire (nom, e-mail ou téléphone, message) envoyé via `mailto:` par défaut. Un commentaire explique comment le brancher sur Formspree ou un autre service.
7. **Pied de page** : mentions légales (lien), réseaux sociaux.

Sur mobile : un **bouton d'appel flottant** toujours visible.

## 8. Qualité

- **Responsive** : 360 px → 1920 px, testé sur mobile.
- **Accessibilité** : contrastes suffisants, `alt` sur les images, navigation au clavier, `lang="fr"`, la 3D est décorative (`aria-hidden`).
- **SEO** : `<title>`, meta description, balises Open Graph, et un bloc **JSON-LD `LocalBusiness`** généré depuis `content.js`.
- **Thème** : toutes les couleurs et polices sont des variables CSS en haut de `style.css` (`--bg`, `--text`, `--accent`, `--font-title`, `--font-body`). `--accent` vient de `content.color`, et la 3D utilise aussi cette couleur.
- Aucune erreur dans la console, aucun lien mort.
- Code **commenté en français**, simplement.

## 9. Fichiers de documentation (dans chaque zip)

- **README.md** : ouvrir le site (double-clic ou serveur local), modifier `content.js`, changer le thème, mettre en ligne (Vercel, Netlify, OVH).
- **ADAPTER.md** : un prompt prêt à coller dans Claude, Cursor, Lovable ou Bolt, par exemple « Adapte ce site pour [nom], [métier] à [ville]… en modifiant uniquement content.js, style.css et les images ».
- **THEME.md** : liste des variables, 3 palettes alternatives proposées, polices utilisées.
- **LICENCE.md** : texte standard, identique pour tous les kits :

> **Licence Lumière.AI**
> - Une licence = une personne.
> - Tu peux utiliser ce kit pour un nombre illimité de projets clients et vendre les sites finis.
> - Tu ne peux pas revendre, partager ou redistribuer le kit lui-même (ou ses modèles 3D) comme template ou ressource.
> - Les modèles 3D et le code restent la propriété de Lumière.AI ; tu reçois un droit d'utilisation.

## 10. Livraison et branchement sur la boutique

Pour chaque kit terminé :

1. **Tester** : ordinateur et mobile, sans WebGL, avec reduced-motion, console vide.
2. **Mettre la démo en ligne** sur Vercel (site statique) → l'adresse de démo, par exemple `https://aube-lumiere.vercel.app`.
3. **Créer le zip** `<id>-v1.0.zip`.
4. **Le déposer** depuis le dossier Lumière.AI :
   `npm run kit:upload -- <id> C:/chemin/vers/<id>-v1.0.zip`
5. **Dans `js/data.js`**, sur la ligne du kit, ajouter ou modifier :
   - `file: "<id>/<id>-v1.0.zip"` (ligne affichée par l'outil)
   - `demo: "https://…"`
   - `img: "assets/kits/<id>.jpg"` → remplacer la photo Unsplash par une **capture du vrai kit** (900×560)
6. Vérifier sur la boutique : page produit, bouton démo, téléchargement depuis « Mon compte ».

Nouvelle version d'un kit : même procédure avec `v1.1`, et une ligne dans `CHANGELOG.md`.

## 11. Prompt de départ (nouvelle conversation par kit)

À coller au début de la conversation, avec ce fichier joint :

```
Je crée le kit « <Nom> » (id : <id>) pour ma boutique Lumière.AI.
Lis le cahier des charges joint et respecte-le entièrement.
Concept 3D : <concept de la section 12>.
Travaille dans le dossier C:\Users\info\Documents\lumiere-kits\<id>.
Commence par me proposer en quelques lignes la direction artistique
(ambiance, palette, typo, déroulé de la scène 3D au scroll),
attends mon accord, puis construis le kit étape par étape.
```

**Pour économiser des tokens :**
- Une conversation neuve par kit, sans historique de la boutique.
- Valider la direction artistique **avant** de coder.
- Demander d'abord la scène 3D seule, puis les sections, puis la doc.
- Pour une retouche, viser un fichier précis (« dans scene.js, rends la lumière plus chaude ») plutôt que « refais tout ».

## 12. Les 12 kits

| id | Nom | Cible | Concept 3D (point de départ) | Thème |
|---|---|---|---|---|
| aube | Aube | Restaurants | Une assiette en céramique ; la vapeur monte et le menu se déplie au scroll | sombre |
| fournil | Fournil | Boulangeries | Une baguette qui dore dans un four, des particules de farine en suspension | clair |
| siphon | Siphon | Plombiers, chauffagistes | Un réseau de tuyaux en cuivre où l'eau circule et se répare au scroll | bold |
| copeau | Copeau | Menuisiers, ébénistes | Une planche de bois qui se sculpte, des copeaux qui s'envolent | clair |
| volt | Volt | Électriciens | Un circuit qui s'allume pièce par pièce dans une maison miniature | bold |
| ciseau | Ciseau | Coiffeurs, barbiers | Des ciseaux chromés qui tournent, reflets de miroir de salon | sombre |
| petale | Pétale | Fleuristes | Un bouquet qui éclot en trois temps au scroll | clair |
| galet | Galet | Paysagistes | Un jardin miniature qui pousse, de la terre nue aux massifs fleuris | clair |
| atelier | Atelier | Agences créatives | Des formes graphiques modulaires qui s'assemblent en logo | bold |
| prisme | Prisme | SaaS | Un prisme de verre qui décompose la lumière en fonctionnalités | sombre |
| seuil | Seuil | Agences immobilières | Une maison d'architecte qui s'ouvre pièce par pièce | clair |
| lueur | Lueur | Photographes | Un objectif d'appareil photo dont l'iris s'ouvre sur la galerie | sombre |

Les concepts sont des points de départ : à affiner lors de la proposition de direction artistique.
