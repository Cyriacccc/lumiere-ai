// ===== Lumière.AI — écouter les webhooks Stripe en local =====
//
// Utilisation (dans un 2e terminal, pendant que npm run dev tourne) :
//   npm run stripe:listen
//
// 1. Lit ta clé Stripe dans .env (la même que le site → même compte Stripe)
// 2. Récupère le secret de signature et l'écrit dans .env (STRIPE_WEBHOOK_SECRET)
// 3. Transmet les événements Stripe à http://localhost:5173/api/stripe-webhook

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { parseEnv } from "node:util";

const EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "charge.refunded",
].join(",");
const PORT = process.env.PORT || 5173;

// Trouve stripe.exe (même si le terminal n'a pas encore le PATH à jour)
function findStripe() {
  try { execFileSync("stripe", ["--version"], { stdio: "ignore" }); return "stripe"; } catch {}
  const winget = path.join(os.homedir(), "AppData/Local/Microsoft/WinGet/Packages");
  if (fs.existsSync(winget)) {
    const dir = fs.readdirSync(winget).find((d) => d.startsWith("Stripe.StripeCli"));
    if (dir) return path.join(winget, dir, "stripe.exe");
  }
  console.log("✗ Stripe CLI introuvable. Installe-le avec : winget install --id Stripe.StripeCli");
  process.exit(1);
}

const envText = fs.readFileSync(".env", "utf8");
const key = parseEnv(envText).STRIPE_SECRET_KEY;
if (!key) { console.log("✗ STRIPE_SECRET_KEY manquant dans .env"); process.exit(1); }

const stripe = findStripe();

// Secret de signature pour CE compte Stripe
const secret = execFileSync(stripe, ["listen", "--api-key", key, "--print-secret"], { encoding: "utf8" }).trim();
if (!secret.startsWith("whsec_")) { console.log("✗ Impossible d'obtenir le secret du webhook :", secret); process.exit(1); }

// Écrit (ou remplace) STRIPE_WEBHOOK_SECRET dans .env — Vite redémarre tout seul
const line = `STRIPE_WEBHOOK_SECRET=${secret}`;
const updated = /^STRIPE_WEBHOOK_SECRET=.*$/m.test(envText)
  ? envText.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, line)
  : envText.replace(/\s*$/, "\n") + line + "\n";
if (updated !== envText) fs.writeFileSync(".env", updated);
console.log("✓ Secret du webhook à jour dans .env");
console.log(`✓ Écoute des événements Stripe → http://localhost:${PORT}/api/stripe-webhook (Ctrl + C pour arrêter)\n`);

spawn(stripe, ["listen", "--api-key", key, "--forward-to", `localhost:${PORT}/api/stripe-webhook`, "--events", EVENTS], { stdio: "inherit" })
  .on("exit", (code) => process.exit(code ?? 0));
