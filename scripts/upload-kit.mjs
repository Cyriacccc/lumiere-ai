// ===== Lumière.AI — déposer le zip d'un kit dans Supabase =====
//
// Utilisation (depuis le dossier du projet) :
//   npm run kit:upload -- <id-du-kit> <chemin/vers/le-fichier.zip>
// Exemple :
//   npm run kit:upload -- aube C:/Users/info/Documents/lumiere-kits/aube-v1.0.zip
//
// Le zip est rangé dans l'espace privé « kits » sous <id>/<nom-du-fichier>.zip.
// Le script t'affiche ensuite la ligne à ajouter dans js/data.js.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const [id, zipPath] = process.argv.slice(2);
if (!id || !zipPath) {
  console.log("Utilisation : npm run kit:upload -- <id-du-kit> <chemin/vers/le-fichier.zip>");
  process.exit(1);
}

// Vérifie que l'id existe dans le catalogue
const data = fs.readFileSync("js/data.js", "utf8");
const { PRODUCTS } = vm.runInNewContext(data + "\n;({ PRODUCTS })");
const product = PRODUCTS.find((p) => p.id === id);
if (!product) {
  console.log(`✗ Aucun produit avec l'id « ${id} » dans js/data.js.`);
  console.log("  Ids disponibles : " + PRODUCTS.map((p) => p.id).join(", "));
  process.exit(1);
}

if (!fs.existsSync(zipPath) || !zipPath.toLowerCase().endsWith(".zip")) {
  console.log(`✗ Fichier zip introuvable : ${zipPath}`);
  process.exit(1);
}

// Clés lues uniquement dans le .env de ce dossier
const env = parseEnv(fs.readFileSync(".env", "utf8"));
const url = (env.SUPABASE_URL || "").trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
if (!url || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.log("✗ SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant dans le fichier .env");
  process.exit(1);
}
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const fileName = path.basename(zipPath).replace(/[^a-zA-Z0-9._-]/g, "-");
const storagePath = `${id}/${fileName}`;
const bytes = fs.readFileSync(zipPath);

console.log(`Envoi de ${fileName} (${(bytes.length / 1024 / 1024).toFixed(2)} Mo) pour « ${product.name} »…`);
const { error } = await admin.storage.from("kits").upload(storagePath, bytes, {
  contentType: "application/zip",
  upsert: true, // remplace le fichier s'il existe déjà (nouvelle version)
});

if (error) {
  console.log("✗ Échec : " + error.message);
  if (/bucket/i.test(error.message)) console.log("  As-tu bien exécuté supabase/002_telechargements.sql dans Supabase ?");
  process.exit(1);
}

console.log("✓ Zip déposé dans Supabase : kits/" + storagePath);
console.log("");
console.log(`Dernière étape : dans js/data.js, sur la ligne du produit « ${id} », ajoute :`);
console.log(`  file: "${storagePath}",`);
