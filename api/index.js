// ===== Lumière.AI — l'API en ligne (fonction Vercel) =====
// C'est la même API qu'en local (server/api.js), branchée sur Vercel.
// vercel.json envoie toutes les adresses /api/... vers ce fichier.
// Les clés secrètes viennent des variables d'environnement du projet Vercel
// (Settings → Environment Variables), jamais du code.
import { createApi } from "../server/api.js";

const api = createApi({ root: process.cwd(), env: process.env });

export default function handler(req, res) {
  return api(req, res, () => {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Adresse d'API inconnue" }));
  });
}
