// ===== Lumière.AI — e-mails automatiques (via Resend) =====
// Resend : resend.com — gratuit jusqu'à 3 000 e-mails/mois.
// On appelle simplement leur API avec fetch (pas besoin de bibliothèque).

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const euros = (cents) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export function createMailer(env) {
  const enabled = Boolean(env.RESEND_API_KEY);
  const from = env.EMAIL_FROM || "Lumière.AI <onboarding@resend.dev>";
  const site = (env.SITE_URL || "http://localhost:5173").replace(/\/+$/, "");

  async function send({ to, subject, html, replyTo }) {
    if (!enabled || !to) return false;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!res.ok) {
      console.error("[email] échec :", res.status, (await res.text()).slice(0, 200));
      return false;
    }
    return true;
  }

  // Habillage commun : fond clair, en-tête Lumière.AI, bouton doré
  const layout = (title, body, cta) => `<!DOCTYPE html><html lang="fr"><body style="margin:0;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#1f1b24">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec;padding:32px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
      <tr><td style="background:#0d0b10;padding:22px 28px;color:#f6f1e9;font-size:20px;font-family:Georgia,serif"><span style="color:#f5b942">✦</span> Lumière<span style="color:#f5b942">.AI</span></td></tr>
      <tr><td style="padding:28px">
        <h1 style="margin:0 0 14px;font-family:Georgia,serif;font-weight:normal;font-size:26px">${title}</h1>
        ${body}
        ${cta ? `<p style="margin:26px 0 6px"><a href="${cta.url}" style="background:#f5b942;color:#1a1205;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block">${cta.label}</a></p>` : ""}
      </td></tr>
      <tr><td style="padding:16px 28px;background:#faf8f5;color:#8a8290;font-size:12px">Lumière.AI · Des sites finis pour ceux qui créent des sites, et pour les artisans.</td></tr>
    </table>
  </td></tr></table></body></html>`;

  const itemsTable = (items) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:8px 0">
    ${items.map((i) => `<tr><td style="padding:9px 0;border-bottom:1px solid #eee">${esc(i.description)}${i.recurring ? ` <span style="color:#8a8290">(/${i.recurring === "month" ? "mois" : "an"})</span>` : ""}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #eee;white-space:nowrap">${euros(i.amount)}</td></tr>`).join("")}
  </table>`;

  // ---------- Au client : confirmation de commande ----------
  async function orderConfirmation({ to, name, items, total, hasSite }) {
    const hasKits = items.some((i) => !/site|hébergement/i.test(i.description)); // kits, apps, accès…
    const body = `
      <p style="line-height:1.6">${name ? `Bonjour ${esc(name)},` : "Bonjour,"}<br>merci pour ta commande, le paiement est bien confirmé.</p>
      ${itemsTable(items)}
      <p style="text-align:right;font-weight:bold;margin:6px 0 18px">Total payé : ${euros(total)}</p>
      <p style="line-height:1.6;color:#4a4250">
        ${hasKits ? "Tes kits sont disponibles dans <b>Mon compte → Ma bibliothèque</b>.<br>" : ""}
        ${hasSite ? "Pour ton site, on te contacte sous 24 h pour la mise en ligne. Tu peux suivre son avancement dans <b>Mon compte → Mes sites</b>." : ""}
      </p>
      <p style="color:#8a8290;font-size:13px">Le reçu Stripe t'est envoyé séparément. Une question ? Réponds simplement à cet e-mail.</p>`;
    return send({ to, subject: "✦ Ta commande Lumière.AI est confirmée", html: layout("Merci pour ta commande !", body, { url: `${site}/compte.html`, label: "Voir mon compte" }), replyTo: env.ADMIN_EMAIL });
  }

  // ---------- À toi : nouvelle commande ----------
  async function adminNotification({ customer, items, total, sites }) {
    const siteBlocks = sites.map((s) => `
      <div style="background:#fbf6ec;border-left:3px solid #f5b942;padding:12px 16px;margin:14px 0;border-radius:0 10px 10px 0;font-size:14px;line-height:1.6">
        <b>🔧 Site à construire : ${esc(s.nom)}</b><br>
        Métier : ${esc(s.metier)} · Ville : ${esc(s.ville)}<br>
        Téléphone : ${esc(s.tel)}<br>
        Modèle : ${esc(s.modele)} · Formule : ${esc(s.formule)}<br>
        Accroche : ${esc(s.accroche)}<br>
        Horaires : ${esc(s.horaires)} · Couleur : ${esc(s.couleur)}<br>
        Services : ${esc(String(s.services || "").split("\n").join(", "))}
      </div>`).join("");
    const body = `
      <p style="line-height:1.6">Client : <b>${esc(customer)}</b></p>
      ${itemsTable(items)}
      <p style="text-align:right;font-weight:bold;margin:6px 0">Total : ${euros(total)}</p>
      ${siteBlocks}`;
    return send({ to: env.ADMIN_EMAIL, subject: `🔔 Nouvelle commande · ${euros(total)}${sites.length ? " · site artisan" : ""}`, html: layout("Nouvelle commande", body, { url: "https://dashboard.stripe.com/payments", label: "Ouvrir Stripe" }) });
  }

  // ---------- Au client : avancement de son site ----------
  async function siteStatus({ to, name, siteName, status, url }) {
    const texts = {
      en_cours: {
        subject: `🔧 On construit ton site « ${siteName} »`,
        title: "Ton site est en construction",
        body: "Bonne nouvelle : on a commencé à construire ton site avec les infos que tu nous as données. On te prévient dès qu'il est en ligne.",
      },
      en_ligne: {
        subject: `🎉 Ton site « ${siteName} » est en ligne !`,
        title: "Ton site est en ligne !",
        body: `Ton site est publié et visible par tes clients${url ? ` à l'adresse <a href="${esc(url)}" style="color:#b07a10">${esc(url)}</a>` : ""}. Tu as 30 jours de modifications illimitées : réponds simplement à cet e-mail pour demander un changement.`,
      },
    }[status];
    if (!texts) return false;
    const html = layout(texts.title, `<p style="line-height:1.6">${name ? `Bonjour ${esc(name)},` : "Bonjour,"}<br>${texts.body}</p>`,
      status === "en_ligne" && url ? { url, label: "Voir mon site" } : { url: `${site}/compte.html`, label: "Suivre mon site" });
    return send({ to, subject: texts.subject, html, replyTo: env.ADMIN_EMAIL });
  }

  return { enabled, orderConfirmation, adminNotification, siteStatus };
}
