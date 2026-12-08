// Configuration Vite
// - le site a quatre pages HTML (accueil, page produit, compte, page merci)
// - pendant `npm run dev`, Vite fait aussi tourner la mini-API (/api/...)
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

export default defineConfig({
  plugins: [
    {
      name: "lumiere-api",
      configureServer(server) {
        // (Vite relance tout seul le serveur quand tu modifies le .env)
        server.middlewares.use(createApi({ root: process.cwd(), env: readDotEnv() }));
      },
    },
  ],
  build: {
    rollupOptions: {
      input: { main: "index.html", kit: "kit.html", compte: "compte.html", merci: "merci.html", admin: "admin.html", cgv: "cgv.html", mentions: "mentions-legales.html", confidentialite: "confidentialite.html" },
    },
  },
});
