// Configuration Vite
// - `npm run dev` : site + mini-API (/api/...) en local
// - `npm run build` : site prêt à mettre en ligne dans dist/ (l'API, elle,
//   tourne sur Vercel grâce à api/index.js)
import fs from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vite";
import { createApi } from "./server/api.js";

// On lit UNIQUEMENT le fichier .env de ce dossier.
// (loadEnv de Vite donnerait la priorité aux variables de Windows : une
//  variable SUPABASE_URL créée pour un autre projet prendrait le dessus.)
function readDotEnv() {
  try {
    return parseEnv(fs.readFileSync(new URL("./.env", import.meta.url), "utf8"));
  } catch {
    return {}; // pas encore de fichier .env
  }
}

// Nos scripts sont des scripts « classiques » (pas des modules) : Vite ne les
// copie pas tout seul dans dist/. Idem pour les images citées dans data.js.
const COPY_AS_IS = ["js", "assets"];

// Copie récursive simple (fs.cpSync plante sous Windows avec un chemin accentué)
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = `${from}/${entry.name}`;
    const dest = `${to}/${entry.name}`;
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

export default defineConfig({
  plugins: [
    {
      name: "lumiere-api",
      configureServer(server) {
        // (Vite relance tout seul le serveur quand tu modifies le .env)
        server.middlewares.use(createApi({ root: process.cwd(), env: readDotEnv() }));
      },
    },
    {
      name: "lumiere-copie",
      apply: "build",
      writeBundle(options) {
        for (const dir of COPY_AS_IS) copyDir(dir, `${options.dir}/${dir}`);
      },
    },
  ],
  build: {
    assetsDir: "static", // le CSS compilé va dans dist/static (assets/ = nos images)
    rollupOptions: {
      input: { main: "index.html", kit: "kit.html", compte: "compte.html", merci: "merci.html", admin: "admin.html", cgv: "cgv.html", mentions: "mentions-legales.html", confidentialite: "confidentialite.html" },
    },
  },
});
