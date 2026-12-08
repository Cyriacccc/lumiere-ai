// ===== Lumière.AI — page « Mon compte » =====
// Déconnecté : formulaires de connexion / inscription.
// Connecté : bibliothèque (kits, apps, blocs), sites commandés, abonnement.

const root = $("#account");
const params = new URLSearchParams(location.search);
const next = params.get("next"); // ex : "panier"
let mode = "login"; // "login" | "signup" | "forgot" (demande de lien) | "reset" (nouveau mot de passe)
// Arrivée depuis le lien « mot de passe oublié » reçu par e-mail
if (params.get("reset")) mode = "reset";
let notice = ""; // message à garder affiché (ex : lien expiré)

const STATUS = {
  en_attente: ["En attente", "On prépare ton site"],
  en_cours: ["En cours", "On construit ton site"],
  en_ligne: ["En ligne ✓", "Ton site est publié"],
};
const date = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// ---------- Mot de passe oublié ----------
function forgotHTML() {
  return `
  <div class="container auth-wrap">
    <div class="auth-card">
      <span class="eyebrow">Mot de passe oublié</span>
      <h1>Pas de panique</h1>
      <p class="muted">Entre ton e-mail : on t'envoie un lien pour choisir un nouveau mot de passe.</p>
      <form id="forgot-form" class="auth-form">
        <label>E-mail<input name="email" type="email" required autocomplete="email" /></label>
        <button class="btn btn-primary btn-block">Recevoir le lien</button>
        <p class="auth-msg ${notice ? "error" : ""}" id="auth-msg">${notice}</p>
      </form>
      <button class="link-btn" data-mode="login">← Retour à la connexion</button>
    </div>
  </div>`;
}

function resetHTML() {
  return `
  <div class="container auth-wrap">
    <div class="auth-card">
      <span class="eyebrow">Nouveau mot de passe</span>
      <h1>Choisis ton nouveau mot de passe</h1>
      <form id="reset-form" class="auth-form">
        <label>Nouveau mot de passe<input name="password" type="password" required minlength="6" autocomplete="new-password" /></label>
        <label>Confirme-le<input name="confirm" type="password" required minlength="6" autocomplete="new-password" /></label>
        <button class="btn btn-primary btn-block">Enregistrer</button>
        <p class="auth-msg" id="auth-msg"></p>
      </form>
    </div>
  </div>`;
}

async function submitForgot(form) {
  const msg = $("#auth-msg");
  const btn = form.querySelector("button");
  btn.disabled = true;
  msg.className = "auth-msg";
  msg.textContent = "Envoi…";
  const { error } = await sb.auth.resetPasswordForEmail(new FormData(form).get("email"), {
    redirectTo: location.origin + "/compte.html?reset=1", // doit être dans les Redirect URLs de Supabase
  });
  btn.disabled = false;
  if (error) return showError(msg, error);
  // Même message que le compte existe ou non (on ne révèle pas qui est client)
  msg.className = "auth-msg ok";
  msg.textContent = "Si un compte existe avec cet e-mail, tu vas recevoir un lien. Pense à regarder tes spams.";
}

async function submitReset(form) {
  const f = Object.fromEntries(new FormData(form).entries());
  const msg = $("#auth-msg");
  if (f.password !== f.confirm) {
    msg.className = "auth-msg error";
    msg.textContent = "Les deux mots de passe ne sont pas identiques.";
    return;
  }
  const btn = form.querySelector("button");
  btn.disabled = true;
  const { error } = await sb.auth.updateUser({ password: f.password });
  btn.disabled = false;
  if (error) return showError(msg, error);
  mode = "login";
  history.replaceState(null, "", "compte.html");
  toast("Mot de passe modifié ✓");
  render();
}

// ---------- Déconnecté ----------
function authHTML() {
  const signup = mode === "signup";
  return `
  <div class="container auth-wrap">
    <div class="auth-card">
      <span class="eyebrow">Espace client</span>
      <h1>${signup ? "Crée ton compte" : "Bon retour !"}</h1>
      <p class="muted">${next === "panier" ? "Connecte-toi pour finaliser ta commande : ton panier est gardé." : "Retrouve tes kits, tes téléchargements et le suivi de ton site."}</p>

      <div class="who">
        <button class="${!signup ? "active" : ""}" data-mode="login">Connexion</button>
        <button class="${signup ? "active" : ""}" data-mode="signup">Créer un compte</button>
      </div>

      <form id="auth-form" class="auth-form">
        ${signup ? `
        <label>Ton nom<input name="full_name" required autocomplete="name" /></label>
        <div class="role-pick">
          <label><input type="radio" name="role" value="pro" checked /><span><b>Je crée des sites</b><small>Freelance · Agence · Étudiant</small></span></label>
          <label><input type="radio" name="role" value="artisan" /><span><b>Je suis artisan</b><small>Je veux mon propre site</small></span></label>
        </div>` : ""}
        <label>E-mail<input name="email" type="email" required autocomplete="email" /></label>
        <label>Mot de passe<input name="password" type="password" required minlength="6" autocomplete="${signup ? "new-password" : "current-password"}" /></label>
        <button class="btn btn-primary btn-block">${signup ? "Créer mon compte" : "Se connecter"}</button>
        <p class="auth-msg" id="auth-msg"></p>
      </form>
      ${!signup ? `<button class="link-btn" data-mode="forgot">Mot de passe oublié ?</button>` : ""}
    </div>
  </div>`;
}

async function submitAuth(form) {
  const f = Object.fromEntries(new FormData(form).entries());
  const msg = $("#auth-msg");
  const btn = form.querySelector("button");
  btn.disabled = true;
  msg.className = "auth-msg";
  msg.textContent = "Un instant…";

  if (mode === "signup") {
    const { data, error } = await sb.auth.signUp({
      email: f.email,
      password: f.password,
      options: {
        data: { full_name: f.full_name, role: f.role }, // copié dans la table profiles
        emailRedirectTo: location.origin + "/compte.html" + (next ? "?next=" + next : ""),
      },
    });
    btn.disabled = false;
    if (error) return showError(msg, error);
    storeAudience(f.role);
    if (!data.session) {
      msg.className = "auth-msg ok";
      msg.textContent = "Compte créé ! Clique sur le lien reçu par e-mail pour l'activer, puis reviens ici.";
    }
    return; // si connecté directement, onAuthStateChange redessine la page
  }

  const { error } = await sb.auth.signInWithPassword({ email: f.email, password: f.password });
  btn.disabled = false;
  if (error) showError(msg, error);
}

function showError(el, error) {
  const fr = {
    "Invalid login credentials": "E-mail ou mot de passe incorrect.",
    "Email not confirmed": "Confirme d'abord ton e-mail avec le lien reçu.",
    "User already registered": "Un compte existe déjà avec cet e-mail : connecte-toi.",
    "New password should be different from the old password.": "Choisis un mot de passe différent de l'ancien.",
    "Auth session missing!": "Le lien a expiré. Redemande un lien « mot de passe oublié ».",
    "email rate limit exceeded": "Trop de demandes d'e-mail : réessaie dans une heure.",
  };
  el.className = "auth-msg error";
  el.textContent = fr[error.message] || error.message;
}

// ---------- Connecté ----------
async function dashboardHTML() {
  const [{ data: profile }, { data: purchases }, { data: sites }, isAdmin] = await Promise.all([
    sb.from("profiles").select("full_name, role, created_at").eq("id", user.id).maybeSingle(),
    sb.from("purchases").select("product_id, kind, amount, expires_at, created_at").order("created_at", { ascending: false }),
    sb.from("site_orders").select("id, kit_id, offer, infos, status, subscription_status, site_url, created_at").order("created_at", { ascending: false }),
    // Le serveur dit si ce compte est l'administrateur (ADMIN_EMAIL)
    fetch("/api/admin/me", { headers: { Authorization: "Bearer " + (await authToken()) } }).then((r) => r.json()).then((j) => j.admin).catch(() => false),
  ]);

  const items = (purchases || []).filter((r) => ["kit", "app", "bloc"].includes(r.kind));
  const plans = (purchases || []).filter((r) => r.kind === "plan" || r.kind === "addon");
  const name = profile?.full_name || user.email.split("@")[0];
  // Un abonnement Stripe existe (accès Annuel, option d'app ou forfait mensuel d'un site) → portail client
  const hasSubs = plans.some((r) => r.product_id !== "plan-À vie") || (sites || []).length > 0;

  // Avec un accès Annuel / à vie, toute la collection est dans la bibliothèque
  const library = hasAllAccess()
    ? PRODUCTS.map((p) => ({ p, row: items.find((r) => r.product_id === p.id) }))
    : items.map((r) => ({ p: findProduct(r.product_id), row: r })).filter((x) => x.p);

  return `
  <div class="container">
    <div class="account-head">
      <div>
        <span class="eyebrow">${profile?.role === "artisan" ? "Espace artisan" : "Espace créateur"}</span>
        <h1>Salut ${esc(name)} 👋</h1>
        <p class="muted">${esc(user.email)}${profile?.created_at ? " · client depuis le " + date(profile.created_at) : ""}</p>
      </div>
      <div class="badges-inline">
        ${isAdmin ? `<a class="btn btn-primary" href="admin.html">Espace admin</a>` : ""}
        ${hasSubs ? `<button class="btn btn-ghost" id="portal" title="Résilier, changer de carte bancaire, télécharger tes factures">Abonnements et factures</button>` : ""}
        <button class="btn btn-ghost" id="logout">Se déconnecter</button>
      </div>
    </div>

    ${plans.length ? `
    <section class="account-block">
      <h2>Mes abonnements</h2>
      <div class="rows">
        ${plans.map((r) => {
          const expired = r.expires_at && new Date(r.expires_at) < new Date();
          const label = r.product_id === "plan-Annuel" ? "Accès Annuel — tous les kits" : r.product_id === "plan-À vie" ? "Accès à vie — tous les kits" : (findProduct(r.product_id.replace("addon-", ""))?.name || r.product_id) + " (option du site)";
          return `<div class="row-item"><span><b>${esc(label)}</b><small>${r.expires_at ? (expired ? "Expiré le " : "Jusqu'au ") + date(r.expires_at) : r.kind === "addon" ? r.amount + " €/mois" : "À vie"}</small></span><span class="status ${expired ? "" : "on"}">${expired ? "Expiré" : "Actif"}</span></div>`;
        }).join("")}
      </div>
    </section>` : ""}

    <section class="account-block">
      <h2>Mes sites</h2>
      ${(sites || []).length ? `<div class="rows">
        ${sites.map((s) => {
          const kit = findProduct(s.kit_id);
          const offer = ARTISAN_OFFERS.find((o) => o.id === s.offer);
          const [label, help] = STATUS[s.status] || [s.status, ""];
          // État de l'abonnement mensuel, tenu à jour par le webhook Stripe
          const sub = { past_due: ["Paiement en retard", "wait"], canceling: ["Résiliation prévue", "wait"], canceled: ["Abonnement résilié", ""], unpaid: ["Impayé", ""] }[s.subscription_status];
          return `<div class="row-item">
            <span><b>${esc(s.infos?.nom || "Mon site")}</b><small>Modèle ${esc(kit?.name || s.kit_id)} · formule ${esc(offer?.name || s.offer)} · commandé le ${date(s.created_at)}</small></span>
            <span class="badges-inline">
              ${s.site_url ? `<a class="link-btn" href="${esc(s.site_url)}" target="_blank" rel="noopener">Voir mon site ↗</a>` : ""}
              ${sub ? `<span class="status ${sub[1]}">${sub[0]}</span>` : ""}
              <span class="status ${s.status === "en_ligne" ? "on" : "wait"}" title="${help}">${label}</span>
            </span>
          </div>`;
        }).join("")}
      </div>` : `<p class="muted empty">Aucun site commandé. <a href="index.html#artisans">Créer mon site →</a></p>`}
    </section>

    <section class="account-block">
      <h2>Ma bibliothèque ${library.length ? `<small>${library.length}</small>` : ""}</h2>
      ${library.length ? `<div class="library">
        ${library.map(({ p, row }) => `
        <div class="lib-item">
          <a href="${productUrl(p)}" class="lib-img" style="background:linear-gradient(135deg, ${p.colors[0]}, #0d0b10)">${p.img ? `<img src="${p.img}" alt="" loading="lazy" />` : `<span>${p.icon}</span>`}</a>
          <div class="lib-body">
            <b>${esc(p.name)}</b>
            <small>${TYPE_LABEL[p.type].slice(0, -1)} · ${row ? "obtenu le " + date(row.created_at) : "inclus dans ton accès"}</small>
            ${p.file
              ? `<button class="btn btn-ghost" data-download="${p.id}">⬇ Télécharger</button>`
              : `<button class="btn btn-ghost" disabled title="Le fichier sera ajouté bientôt">Bientôt disponible</button>`}
          </div>
        </div>`).join("")}
      </div>` : `<p class="muted empty">Ta bibliothèque est vide. <a href="index.html#collection">Parcourir les kits →</a></p>`}
    </section>
  </div>`;
}

// ---------- Téléchargement ----------
// Le serveur vérifie l'achat puis renvoie un lien temporaire (10 min) vers le zip privé
async function download(btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Préparation…";
  try {
    const res = await fetch("/api/download?id=" + encodeURIComponent(btn.dataset.download), {
      headers: { Authorization: "Bearer " + (await authToken()) },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Téléchargement impossible");
    location.href = data.url; // lance le téléchargement du zip
    toast(`Téléchargement lancé · encore ${data.left} aujourd'hui`);
  } catch (err) {
    toast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

// ---------- Portail client Stripe ----------
// Page sécurisée de Stripe : résiliation, carte bancaire, factures. Retour ici ensuite.
async function openPortal(btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Ouverture…";
  try {
    const res = await fetch("/api/portal", { method: "POST", headers: { Authorization: "Bearer " + (await authToken()) } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Impossible d'ouvrir le portail");
    location.href = data.url;
  } catch (err) {
    toast(err.message);
    btn.disabled = false;
    btn.textContent = label;
  }
}

// ---------- Affichage ----------
async function render() {
  await sbReady;
  if (!sb) {
    root.innerHTML = `
      <div class="container auth-wrap"><div class="auth-card">
        <h1>Comptes pas encore activés</h1>
        <p class="muted">Ajoute SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY dans le fichier .env, puis relance <b>npm run dev</b>.</p>
      </div></div>`;
    return;
  }
  // Lien « mot de passe oublié » : Supabase a connecté le client grâce au lien → nouveau mot de passe
  if (mode === "reset") {
    if (user) { root.innerHTML = resetHTML(); return; }
    mode = "forgot"; // lien expiré ou déjà utilisé
    notice = "Ce lien a expiré ou a déjà servi. Redemande-en un.";
    root.innerHTML = forgotHTML();
    return;
  }
  if (!user) {
    root.innerHTML = mode === "forgot" ? forgotHTML() : authHTML();
    return;
  }
  if (next === "panier") { location.href = "index.html?panier=1"; return; }
  root.innerHTML = await dashboardHTML();
}

document.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  if (el.dataset.mode) { mode = el.dataset.mode; notice = ""; root.innerHTML = mode === "forgot" ? forgotHTML() : authHTML(); }
  if (el.id === "logout") { await sb.auth.signOut(); toast("À bientôt !"); }
  if (el.dataset.download) download(el);
  if (el.id === "portal") openPortal(el);
});

document.addEventListener("submit", (e) => {
  if (e.target.id === "auth-form") { e.preventDefault(); submitAuth(e.target); }
  if (e.target.id === "forgot-form") { e.preventDefault(); submitForgot(e.target); }
  if (e.target.id === "reset-form") { e.preventDefault(); submitReset(e.target); }
});

document.addEventListener("auth:change", render);
render();
