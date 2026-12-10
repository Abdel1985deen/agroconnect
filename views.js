const cfg = require('./config');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fcfa = n => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
const opts = (list, sel) => list.map(o => `<option ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('');
const date = d => esc(String(d || '').slice(0, 16));
const badge = s => `<span class="badge ${esc(s)}">${esc(String(s).replace('_', ' '))}</span>`;
const nl = s => esc(s).replace(/\n/g, '<br>');

function layout(title, body, user, flash) {
  const links = !user
    ? `<a href="/catalogue">Catalogue</a><a href="/producteurs">Producteur</a><a href="/financement">Financement</a><a href="/supermarches">Supermarchés</a><a href="/acheter">Acheteur</a><a href="/investir">Devenir investisseur</a><a href="/connexion">Connexion</a>`
    : user.role === 'admin'
      ? `<a href="/admin">Dossiers</a><a href="/admin/demandes">Demandes</a><a href="/admin/financements">Financements</a><a href="/admin/commandes">Transactions</a><a href="/admin/relations">Relations</a><a href="/admin/annuaire">Annuaire</a><a href="/catalogue">Catalogue</a><a href="/deconnexion">Déconnexion</a>`
      : user.role === 'producteur'
        ? `<a href="/producteur">Mon espace</a><a href="/producteur/produits">Produits</a><a href="/producteur/commandes">Commandes</a><a href="/producteur/offres">Offres</a><a href="/producteur/interesses">Intéressés</a><a href="/producteur/messages">Messages</a><a href="/producteur/developpement">🚀 Développer</a><a href="/deconnexion">Quitter</a>`
        : `<a href="/acheteur">Mon espace</a><a href="/catalogue">Catalogue</a><a href="/acheteur/commandes">Commandes</a><a href="/acheter">Publier un besoin</a><a href="/acheteur/messages">Messages</a><a href="/deconnexion">Quitter</a>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} – ${cfg.APP_NAME}</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css?v=1796760686014"><link rel="stylesheet" href="/anim.css?v=1796760686014"></head><body>
<header><a class="logo" href="/"><img src="/logo.svg" alt="" width="34" height="34"> ${cfg.APP_NAME}</a><nav>${links}</nav></header>
<main>${flash ? `<div class="flash ${flash.type}">${esc(flash.msg)}</div>` : ''}${body}</main>
<section id="video-altechinnov" style="padding:50px 16px;text-align:center;background:#0b2a5b;color:#fff"><h2 style="margin:0 0 8px;font-size:1.8rem">Découvrez Altechinnov et AgroConnect en vidéo</h2><p style="margin:0 0 20px;opacity:.9">Innovation au service du développement.</p><video controls playsinline preload="metadata" style="width:100%;max-width:720px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.4)"><source src="/altechinnov-presentation.mp4" type="video/mp4"></video></section><footer>© ${new Date().getFullYear()} ${cfg.APP_NAME} · géré par ${cfg.ORG_NAME} · <a href="mailto:${cfg.ORG_EMAIL}">${cfg.ORG_EMAIL}</a></footer><script>document.querySelectorAll("nav a").forEach(function(a){if(a.getAttribute("href")===location.pathname)a.classList.add("actif")})</script><script src="/theme.js?v=1796760686014"></script><script src="/whatsapp.js"></script><script src="/anim.js?v=1796760686014"></script><script src="/i18n.js?v=1796760805714"></script><script src="/produits.js?v=1796894228853"></script></body></html>`;
}

function paiementBox() {
  return `<div class="box pay"><h3>💳 Frais d'étude de dossier : ${fcfa(cfg.FRAIS_DOSSIER)}</h3>
<p>Effectuez le paiement sur l'un des numéros ci-dessous, puis joignez la preuve (capture d'écran de la transaction ou du SMS de confirmation).</p>
<ul>${cfg.PAIEMENTS.map(p => `<li><b>${esc(p.operateur)}</b> : <b>${esc(p.numero)}</b><br><small>Au nom de ${esc(p.titulaire)}</small></li>`).join('')}</ul>
<small>Structure : ${cfg.ORG_NAME} · ${cfg.ORG_EMAIL}</small></div>`;
}

const home = s => `<div class="hero"><h1>Producteurs locaux ⇄ Grossistes & supermarchés</h1>
<p>Inscrivez votre entreprise de production ou de transformation alimentaire, faites valider votre dossier et trouvez des clients professionnels.</p>
<a class="btn" href="/inscription/producteur">Je suis producteur</a> <a class="btn" href="/inscription/acheteur">Je suis acheteur</a></div>
<div class="stats"><div class="stat"><b>${s.p}</b>producteurs validés</div><div class="stat"><b>${s.pr}</b>produits en ligne</div><div class="stat"><b>${s.a}</b>acheteurs inscrits</div></div>
<div class="card"><h2>Comment ça marche ?</h2><ol>
<li>Le producteur remplit le formulaire, joint ses documents et paie ${fcfa(cfg.FRAIS_DOSSIER)} d'étude de dossier.</li>
<li>Notre équipe étudie le dossier et le valide.</li>
<li>Le producteur reçoit ses identifiants, publie ses produits, prix et délais de livraison.</li>
<li>Grossistes, supermarchés et redistributeurs consultent le catalogue, envoient des offres et échangent par messagerie.</li></ol></div>`;

const field = (label, name, v, extra = '') => `<label>${label}<input name="${name}" value="${esc(v)}" ${extra}></label>`;
const fileField = (label, name, req) => `<label>${label}${req ? ' *' : ''}<input type="file" name="${name}" accept=".pdf,.jpg,.jpeg,.png,.webp" ${req ? 'required' : ''}></label>`;
const errBox = e => (e ? `<div class="flash err">${esc(e)}</div>` : '');

function formProducteur(b = {}, err) {
  return `<h1>Inscription producteur / transformateur</h1>${errBox(err)}
<form method="post" enctype="multipart/form-data" class="card">
<h2>1. Votre entreprise</h2>
${field('Nom de l\'entreprise *', 'entreprise', b.entreprise, 'required')}
${field('Nom du responsable *', 'responsable', b.responsable, 'required')}
${field('E-mail *', 'email', b.email, 'type="email" required')}
${field('Téléphone / WhatsApp *', 'telephone', b.telephone, 'required')}
${field('Ville / localité *', 'ville', b.ville, 'required')}
<label>Catégorie principale<select name="categorie">${opts(cfg.CATEGORIES, b.categorie)}</select></label>
<label>Présentation de l'activité<textarea name="description" rows="4">${esc(b.description)}</textarea></label>
<h2>2. Documents de certification</h2>
<small>Formats : PDF, JPG, PNG — 5 Mo maximum par fichier.</small>
${fileField('Registre de commerce (RCCM)', 'rccm', true)}
${fileField('IFU (Identifiant Fiscal Unique)', 'ifu', true)}
${fileField('Certificat sanitaire / autorisation (ex. ABSSA)', 'sanitaire', true)}
${fileField('Autre document (facultatif)', 'autre', false)}
<h2>3. Paiement des frais d'étude</h2>${paiementBox()}
<label>Opérateur utilisé<select name="operateur">${opts(cfg.PAIEMENTS.map(p => p.operateur), b.operateur)}</select></label>
${field('Référence / ID de la transaction *', 'reference', b.reference, 'required')}
${fileField('Preuve de paiement', 'preuve', true)}
<label><input type="checkbox" name="accepte" value="1" required> Je certifie l'exactitude des informations et j'ai payé ${fcfa(cfg.FRAIS_DOSSIER)} pour l'étude de mon dossier.</label>
<button>Envoyer mon dossier</button></form>`;
}

function formAcheteur(b = {}, err) {
  return `<h1>Inscription acheteur</h1><p>Grossistes, supermarchés, redistributeurs, restaurants… créez votre compte gratuitement.</p>${errBox(err)}
<form method="post" class="card">
${field('Nom de l\'entreprise *', 'entreprise', b.entreprise, 'required')}
<label>Type d'acheteur<select name="type">${opts(cfg.TYPES_ACHETEUR, b.type)}</select></label>
${field('Nom du contact *', 'nom', b.nom, 'required')}
${field('E-mail *', 'email', b.email, 'type="email" required')}
${field('Téléphone / WhatsApp *', 'telephone', b.telephone, 'required')}
${field('Ville *', 'ville', b.ville, 'required')}
<label>Produits recherchés<textarea name="description" rows="3">${esc(b.description)}</textarea></label>
<label>Mot de passe (6 caractères min.) *<input type="password" name="password" minlength="6" required></label>
<button>Créer mon compte</button></form>`;
}

const connexion = () => `<h1>Connexion</h1><form method="post" class="card">
<label>E-mail<input type="email" name="email" required></label>
<label>Mot de passe<input type="password" name="password" required></label>
<button>Se connecter</button></form>
<p>Producteurs : vos identifiants vous sont envoyés après validation de votre dossier.</p>`;

const merci = () => `<div class="card"><h1>✅ Dossier envoyé</h1>
<p>Votre dossier et votre preuve de paiement ont bien été reçus. Notre équipe va les étudier. Si le dossier est validé, vos identifiants vous seront envoyés par e-mail.</p>
<a class="btn" href="/suivi">Suivre mon dossier</a></div>`;

function suivi(r, email) {
  return `<h1>Suivi de dossier</h1><form method="get" class="card"><label>E-mail utilisé à l'inscription<input type="email" name="email" value="${esc(email)}" required></label><button>Voir l'état</button></form>
${r === null ? '' : r ? `<div class="card"><h3>${esc(r.entreprise)}</h3><p>Dossier : ${badge(r.statut)} · Paiement : ${badge(r.paiement_statut)}</p>${r.statut === 'rejete' ? `<p><b>Motif :</b> ${nl(r.motif_rejet)}</p>` : ''}${r.statut === 'valide' ? '<p>Dossier validé : consultez votre e-mail pour vos identifiants, puis <a href="/connexion">connectez-vous</a>.</p>' : ''}</div>` : '<div class="flash err">Aucun dossier trouvé pour cet e-mail.</div>'}`;
}

function prodCard(p) {
  return `<a class="prod" href="/produit/${p.id}" style="text-decoration:none;color:inherit">${p.image_path ? `<img src="${esc(p.image_path)}" alt="">` : '<div class="ph">📦</div>'}
<div class="in"><b>${esc(p.nom)}</b><br><span class="prix">${fcfa(p.prix)} / ${esc(p.unite)}</span><br><small>${esc(p.entreprise || '')} · ${esc(p.ville || '')}<br>🚚 ${esc(p.delai_livraison)}</small></div></a>`;
}

const catalogue = (list, q, cat) => `<h1>Catalogue</h1><form method="get" class="card">
<input name="q" placeholder="Rechercher un produit…" value="${esc(q)}">
<select name="categorie"><option value="">Toutes catégories</option>${opts(cfg.CATEGORIES, cat)}</select><button>Rechercher</button></form>
<div class="grid">${list.map(prodCard).join('') || '<p>Aucun produit pour le moment.</p>'}</div>`;

function produit(p, user, interested) {
  let acts = '';
  if (!user) acts = `<p><a class="btn" href="/connexion">Connectez-vous</a> ou <a href="/inscription/acheteur">créez un compte acheteur</a> pour contacter ce producteur.</p>`;
  else if (user.role === 'acheteur') acts = `<form method="post" action="/acheteur/interet/${p.id}"><button class="btn2">${interested ? '✔ Intérêt enregistré' : '⭐ Je suis intéressé'}</button></form>
<a class="btn2" href="/acheteur/messages/${p.producteur_id}">💬 Écrire au producteur</a>
<form method="post" action="/acheteur/offre/${p.id}" class="card"><h3>Faire une offre</h3>
<label>Quantité (${esc(p.unite)})<input type="number" name="quantite" min="1" required></label>
<label>Prix proposé par ${esc(p.unite)} (FCFA)<input type="number" name="prix" min="1" value="${p.prix}" required></label>
<label>Message<textarea name="message" rows="2"></textarea></label><button>Envoyer l'offre</button></form>`;
  return `<a href="/catalogue">← Catalogue</a><div class="card">${p.image_path ? `<img src="${esc(p.image_path)}" alt="" style="width:100%;max-height:320px;object-fit:cover;border-radius:8px">` : ''}
<h1>${esc(p.nom)}</h1><p class="prix">${fcfa(p.prix)} / ${esc(p.unite)}</p><p>🚚 Délai de livraison : <b>${esc(p.delai_livraison)}</b></p>
<p>${nl(p.description)}</p><p><small>Catégorie : ${esc(p.categorie)}<br>Producteur : <b>${esc(p.entreprise)}</b> (${esc(p.ville)})</small></p></div>${acts}`;
}

// ---------- Admin ----------
function adminList(rows, statut, counts) {
  return `<h1>Dossiers producteurs</h1><p>
<a class="btn${statut === 'en_attente' ? '' : '2'}" href="/admin?statut=en_attente">En attente (${counts.en_attente || 0})</a>
<a class="btn${statut === 'valide' ? '' : '2'}" href="/admin?statut=valide">Validés (${counts.valide || 0})</a>
<a class="btn${statut === 'rejete' ? '' : '2'}" href="/admin?statut=rejete">Rejetés (${counts.rejete || 0})</a></p>
<div class="scroll"><table><tr><th>Entreprise</th><th>Ville</th><th>Date</th><th>Statut</th><th></th></tr>
${rows.map(r => `<tr><td>${esc(r.entreprise)}</td><td>${esc(r.ville)}</td><td>${date(r.created_at)}</td><td>${badge(r.statut)}</td><td><a href="/admin/dossier/${r.id}">Ouvrir</a></td></tr>`).join('') || '<tr><td colspan="5">Aucun dossier.</td></tr>'}</table></div>`;
}

function adminDossier(d, docs) {
  const lien = f => `/admin/fichier/${encodeURIComponent(f)}`;
  return `<a href="/admin">← Dossiers</a><h1>${esc(d.entreprise)}</h1>
<div class="card"><p>Statut : ${badge(d.statut)} · Paiement : ${badge(d.paiement_statut)}</p>
<p><b>Responsable :</b> ${esc(d.responsable)}<br><b>E-mail :</b> ${esc(d.email)}<br><b>Téléphone :</b> ${esc(d.telephone)}<br><b>Ville :</b> ${esc(d.ville)}<br><b>Catégorie :</b> ${esc(d.categorie)}</p>
<p>${nl(d.description)}</p></div>
<div class="card"><h2>Documents</h2><ul>${docs.map(x => `<li><a target="_blank" href="${lien(x.filename)}">${esc(x.type)}</a></li>`).join('')}</ul></div>
<div class="card"><h2>Paiement déclaré</h2><p>Opérateur : <b>${esc(d.operateur)}</b><br>Référence : <b>${esc(d.reference_paiement)}</b><br>
<a target="_blank" href="${lien(d.preuve_path)}">Voir la preuve de paiement</a><br><small>Montant attendu : ${fcfa(cfg.FRAIS_DOSSIER)}</small></p></div>
${d.statut === 'en_attente' ? `<form method="post" action="/admin/dossier/${d.id}/valider" class="card"><h2>Valider</h2>
<label><input type="checkbox" name="paiement_ok" value="1" required> J'ai vérifié la réception de ${fcfa(cfg.FRAIS_DOSSIER)} et les documents.</label>
<button>✅ Valider et générer les identifiants</button></form>
<form method="post" action="/admin/dossier/${d.id}/rejeter" class="card"><h2>Rejeter</h2>
<label>Motif du rejet<textarea name="motif" rows="3" required></textarea></label><button class="danger">Rejeter le dossier</button></form>` : d.statut === 'rejete' ? `<div class="card"><b>Motif du rejet :</b> ${nl(d.motif_rejet)}</div>` : ''}`;
}

function identifiants(d, pwd) {
  const msg = `Bonjour ${d.responsable}, votre dossier ${d.entreprise} est validé sur ${cfg.APP_NAME}.\nIdentifiant : ${d.email}\nMot de passe : ${pwd}\nConnexion : (adresse du site)/connexion\nChangez ce mot de passe dès votre première connexion.`;
  return `<div class="card"><h1>✅ Dossier validé</h1><p>Identifiants créés (affichés une seule fois) :</p>
<p>Identifiant : <span class="mono">${esc(d.email)}</span><br>Mot de passe : <span class="mono">${esc(pwd)}</span></p>
<p>Un e-mail a été envoyé si le SMTP est configuré. Sinon, copiez ce message (WhatsApp, SMS) :</p>
<textarea rows="6" readonly>${esc(msg)}</textarea><a class="btn" href="/admin">Retour aux dossiers</a></div>`;
}

// ---------- Producteur ----------
const prodDash = (P, s) => `<h1>Bienvenue, ${esc(P.entreprise)}</h1>
<div class="stats"><div class="stat"><b>${s.produits}</b>produits</div><div class="stat"><b>${s.offres}</b>offres à traiter</div><div class="stat"><b>${s.acquis}</b>acquis</div><div class="stat"><b>${s.interesses}</b>intéressés</div></div>
<p><a class="btn" href="/producteur/produits">Gérer mes produits</a><a class="btn2" href="/producteur/offres">Voir les offres</a><a class="btn2" href="/producteur/developpement">🚀 Développer mon entreprise</a><a class="btn2" href="/producteur/profil">Mon mot de passe</a></p>`;

function produitForm(p = {}, action, withImage = true) {
  return `<form method="post" action="${action}" enctype="multipart/form-data" class="card">
${field('Nom du produit *', 'nom', p.nom, 'required')}
<label>Catégorie<select name="categorie">${opts(cfg.CATEGORIES, p.categorie)}</select></label>
<label>Description<textarea name="description" rows="3">${esc(p.description)}</textarea></label>
${field('Prix exact (FCFA) *', 'prix', p.prix, 'type="number" min="1" required')}
<label>Unité de vente<select name="unite">${opts(cfg.UNITES, p.unite)}</select></label>
${field('Délai de livraison * (ex : 3 jours)', 'delai', p.delai_livraison, 'required')}
${withImage ? `<label>Image du produit<input type="file" name="image" accept=".jpg,.jpeg,.png,.webp"></label>` : ''}
<button>Enregistrer</button></form>`;
}

const prodProduits = list => `<h1>Mes produits</h1><h2>Ajouter un produit</h2>${produitForm({}, '/producteur/produits')}
<h2>Mon catalogue</h2><div class="grid">${list.map(p => `<div class="prod">${p.image_path ? `<img src="${esc(p.image_path)}" alt="">` : '<div class="ph">📦</div>'}
<div class="in"><b>${esc(p.nom)}</b><br><span class="prix">${fcfa(p.prix)} / ${esc(p.unite)}</span><br><small>🚚 ${esc(p.delai_livraison)}</small><br>${p.actif ? badge('valide') : '<span class="badge">masqué</span>'}<br>
<a href="/producteur/produits/${p.id}/modifier">Modifier</a>
<form method="post" action="/producteur/produits/${p.id}/basculer"><button class="btn2">${p.actif ? 'Masquer' : 'Afficher'}</button></form></div></div>`).join('') || '<p>Aucun produit.</p>'}</div>`;

function prodOffres(list) {
  const row = o => `<div class="card"><b>${esc(o.produit)}</b> — ${badge(o.statut)}<br>
<small>${esc(o.acheteur)} (${esc(o.type)}, ${esc(o.ville)}) · ${date(o.created_at)}</small><br>
Quantité : <b>${o.quantite} ${esc(o.unite)}</b> · Prix proposé : <b>${fcfa(o.prix_propose)}</b> / ${esc(o.unite)} · Total : <b>${fcfa(o.quantite * o.prix_propose)}</b>
${o.message ? `<p>${nl(o.message)}</p>` : ''}
${o.statut === 'en_attente' ? `<form method="post" action="/producteur/offres/${o.id}/accepter" style="display:inline"><button>Accepter</button></form><form method="post" action="/producteur/offres/${o.id}/refuser" style="display:inline"><button class="danger">Refuser</button></form>` : ''}
<a class="btn2" href="/producteur/messages/${o.acheteur_id}">💬 Écrire</a></div>`;
  const by = s => list.filter(o => o.statut === s).map(row).join('') || '<p>Aucune.</p>';
  return `<h1>Offres reçues</h1><h2>En attente</h2>${by('en_attente')}<h2>Acquis (offres acceptées)</h2>${by('acceptee')}<h2>Refusées</h2>${by('refusee')}`;
}

const prodInteresses = list => `<h1>Entreprises intéressées</h1><div class="scroll"><table><tr><th>Entreprise</th><th>Type</th><th>Produit</th><th>Date</th><th></th></tr>
${list.map(i => `<tr><td>${esc(i.entreprise)}<br><small>${esc(i.ville)}</small></td><td>${esc(i.type)}</td><td>${esc(i.produit)}</td><td>${date(i.created_at)}</td><td><a href="/producteur/messages/${i.acheteur_id}">Écrire</a></td></tr>`).join('') || '<tr><td colspan="5">Aucun intérêt pour le moment.</td></tr>'}</table></div>`;

// ---------- Acheteur ----------
const acheteurDash = (A, offres, interets) => `<h1>Bienvenue, ${esc(A.entreprise)}</h1>
<p><a class="btn" href="/catalogue">Parcourir le catalogue</a><a class="btn2" href="/acheteur/messages">Messages</a></p>
<h2>Mes offres</h2><div class="scroll"><table><tr><th>Produit</th><th>Qté</th><th>Prix proposé</th><th>Statut</th></tr>
${offres.map(o => `<tr><td><a href="/produit/${o.produit_id}">${esc(o.produit)}</a><br><small>${esc(o.entreprise)}</small></td><td>${o.quantite}</td><td>${fcfa(o.prix_propose)}</td><td>${badge(o.statut)}</td></tr>`).join('') || '<tr><td colspan="4">Aucune offre.</td></tr>'}</table></div>
<h2>Produits qui m'intéressent</h2><ul>${interets.map(i => `<li><a href="/produit/${i.produit_id}">${esc(i.produit)}</a> — ${esc(i.entreprise)}</li>`).join('') || '<li>Aucun.</li>'}</ul>`;


// ---------- Développement : partenaires, distributeurs, investisseurs ----------
const DEV = cfg.DEV_TYPES;
const devHub = () => `<h1>🚀 Développer mon entreprise</h1>
<p>Trouvez des partenaires, des distributeurs, des actionnaires et des financements. Vous décrivez votre besoin, choisissez les structures adaptées de notre annuaire, et ${cfg.ORG_NAME} transmet votre demande.</p>
<div class="grid">${Object.entries(DEV).map(([k, d]) => `<a class="card" style="text-decoration:none;color:inherit" href="/producteur/developpement/${k}"><div style="font-size:2rem">${d.icon}</div><b>${esc(d.titre)}</b><br><small>${esc(d.desc)}</small></a>`).join('')}
<a class="card" style="text-decoration:none;color:inherit" href="/producteur/annuaire"><div style="font-size:2rem">📚</div><b>Annuaire complet</b><br><small>Toutes les structures, par catégorie.</small></a>
<a class="card" style="text-decoration:none;color:inherit" href="/producteur/demandes"><div style="font-size:2rem">📨</div><b>Mes demandes</b><br><small>Suivi des envois et des réponses.</small></a></div>`;

function structCard(s) {
  const contact = [s.email && `✉️ ${esc(s.email)}`, s.telephone && `📞 ${esc(s.telephone)}`, s.site && `🌐 <a target="_blank" rel="noopener" href="${esc(s.site)}">${esc(s.site)}</a>`, s.adresse && `📍 ${esc(s.adresse)}`].filter(Boolean).join('<br>');
  return `<b>${esc(s.nom)}</b> <span class="badge">${esc((DEV[s.type] || {}).titre || s.type)}</span><br><small>${esc(s.description)}</small>${contact ? `<br><small>${contact}</small>` : ''}`;
}

function devPage(type, structs, acheteurs, b = {}, err) {
  const d = DEV[type];
  const money = type === 'investisseur' || type === 'financement';
  const sel = b.structures ? [].concat(b.structures).map(String) : null;
  return `<a href="/producteur/developpement">← Développer</a><h1>${d.icon} ${esc(d.titre)}</h1><p>${esc(d.desc)}</p>${type === 'financement' ? '<div class="card pay"><b>Vous voulez un financement ?</b><br>Remplissez le dossier et joignez vos pièces.<br><a class="btn" href="/financement">Remplir ma demande de financement</a></div>' : ''}${errBox(err)}
<form method="post" class="card"><h2>Votre demande</h2>
${field('Objet de la demande *', 'titre', b.titre, 'required')}
<label>Présentez votre entreprise et ce que vous recherchez *<textarea name="message" rows="5" required>${esc(b.message)}</textarea></label>
${money ? field('Montant recherché (FCFA)', 'montant', b.montant, 'type="number" min="0"') : ''}
${type === 'investisseur' ? field('Part du capital proposée (%)', 'part', b.part, 'type="number" min="0" max="100"') : ''}
<h2>Structures destinataires</h2><small>Sélection automatique selon votre besoin. Décochez celles qui ne vous intéressent pas.</small>
${structs.map(s => `<label class="chk"><input type="checkbox" name="structures" value="${s.id}" ${!sel || sel.includes(String(s.id)) ? 'checked' : ''}> ${structCard(s)}</label>`).join('') || '<p>Aucune structure dans cette catégorie.</p>'}
<button>Envoyer ma demande</button></form>
${type === 'distributeur' ? `<h2>Acheteurs inscrits sur la plateforme</h2>${acheteurs.map(a => `<div class="card"><b>${esc(a.entreprise)}</b> <span class="badge">${esc(a.type)}</span><br><small>${esc(a.ville)}</small><br><a class="btn2" href="/producteur/messages/${a.id}">💬 Écrire</a></div>`).join('') || '<p>Aucun grossiste ou redistributeur inscrit pour le moment.</p>'}` : ''}`;
}

function annuaireListe(list, type, admin = false) {
  const base = admin ? '/admin/annuaire' : '/producteur/annuaire';
  return `<h1>📚 Annuaire des structures</h1>
<p><a class="btn${type ? '2' : ''}" href="${base}">Toutes</a>${Object.entries(DEV).map(([k, d]) => `<a class="btn${type === k ? '' : '2'}" href="${base}?type=${k}">${d.icon} ${esc(d.titre)}</a>`).join('')}</p>
${list.map(s => `<div class="card">${structCard(s)}${admin ? `<br>${s.actif ? badge('valide') : '<span class="badge">masquée</span>'} ${!s.email && !s.telephone ? '<span class="badge en_attente">coordonnées à compléter</span>' : ''}<br><a class="btn2" href="/admin/annuaire/${s.id}">Modifier</a><form method="post" action="/admin/annuaire/${s.id}/basculer" style="display:inline"><button class="btn2">${s.actif ? 'Masquer' : 'Afficher'}</button></form>` : ''}</div>`).join('') || '<p>Aucune structure.</p>'}`;
}

function annuaireForm(s = {}, action) {
  return `<form method="post" action="${action}" class="card">
${field('Nom de la structure *', 'nom', s.nom, 'required')}
<label>Catégorie<select name="type">${Object.entries(DEV).map(([k, d]) => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${esc(d.titre)}</option>`).join('')}</select></label>
<label>Description<textarea name="description" rows="3">${esc(s.description)}</textarea></label>
${field('E-mail (pour la transmission automatique)', 'email', s.email, 'type="email"')}
${field('Téléphone', 'telephone', s.telephone)}${field('Site web', 'site', s.site)}${field('Adresse', 'adresse', s.adresse)}
<button>Enregistrer</button></form>`;
}
const adminAnnuaire = (list, type) => annuaireListe(list, type, true) + `<h2>Ajouter une structure</h2>` + annuaireForm({}, '/admin/annuaire');

function mesDemandes(list) {
  return `<h1>📨 Mes demandes</h1>${list.map(d => `<div class="card"><b>${esc(d.titre)}</b> <span class="badge">${esc((DEV[d.type] || {}).titre || d.type)}</span><br>
<small>${date(d.created_at)}${d.montant ? ` · Montant : ${fcfa(d.montant)}` : ''}${d.part_capital ? ` · Capital proposé : ${d.part_capital} %` : ''}</small><p>${nl(d.message)}</p>
<div class="scroll"><table><tr><th>Structure</th><th>État</th><th>Réponse</th></tr>${d.envois.map(e => `<tr><td>${esc(e.nom)}</td><td>${badge(e.statut)}</td><td>${e.reponse ? nl(e.reponse) : '—'}</td></tr>`).join('')}</table></div></div>`).join('') || '<p>Aucune demande envoyée. <a href="/producteur/developpement">Commencer</a></p>'}`;
}

function adminDemandes(list, statut) {
  const tab = (s, label) => `<a class="btn${statut === s ? '' : '2'}" href="/admin/demandes?statut=${s}">${label}</a>`;
  return `<h1>Demandes de développement</h1><p>${tab('a_transmettre', 'À transmettre')}${tab('transmise', 'Transmises')}${tab('reponse', 'Réponses reçues')}</p>
${list.map(e => `<div class="card"><b>${esc(e.entreprise)}</b> → <b>${esc(e.structure)}</b> ${badge(e.statut)}<br>
<small>${esc((DEV[e.type] || {}).titre || e.type)} · ${esc(e.titre)} · ${date(e.d_date)}<br>Destinataire : ${e.s_email ? esc(e.s_email) : '<b>pas d\'e-mail : transmission manuelle</b>'}${e.s_tel ? ' · ' + esc(e.s_tel) : ''}</small>
<textarea rows="8" readonly>${esc(e.texte)}</textarea>
${e.statut === 'a_transmettre' ? `<form method="post" action="/admin/envois/${e.id}/transmettre"><button>${e.s_email ? '✉️ Envoyer maintenant' : '✔ Marquer comme transmise'}</button></form>` : ''}
${e.statut !== 'reponse' ? `<form method="post" action="/admin/envois/${e.id}/reponse"><label>Réponse de la structure<textarea name="reponse" rows="2" required></textarea></label><button class="btn2">Enregistrer la réponse</button></form>` : `<p><b>Réponse :</b> ${nl(e.reponse)}</p>`}</div>`).join('') || '<p>Aucune demande.</p>'}`;
}

// ---------- Messagerie ----------
const convList = (title, items, base) => `<h1>${esc(title)}</h1>${items.map(i => `<a class="card" style="display:block;text-decoration:none;color:inherit" href="${base}/${i.id}"><b>${esc(i.entreprise)}</b><br><small>${esc(i.sous || '')}</small></a>`).join('') || '<p>Aucune conversation.</p>'}`;

const thread = (title, msgs, own, action, back) => `<a href="${back}">← Retour</a><h1>${esc(title)}</h1>
<div class="chat">${msgs.map(m => `<div class="msg ${m.from_role === own ? 'me' : 'them'}"><p>${nl(m.contenu)}</p><small>${date(m.created_at)}</small></div>`).join('') || '<p>Aucun message.</p>'}</div>
<form method="post" action="${action}" class="card"><textarea name="contenu" rows="3" placeholder="Votre message…" required></textarea><button>Envoyer</button></form>`;

const profil = () => `<h1>Changer mon mot de passe</h1><form method="post" class="card">
<label>Mot de passe actuel<input type="password" name="ancien" required></label>
<label>Nouveau mot de passe (6 caractères min.)<input type="password" name="nouveau" minlength="6" required></label><button>Modifier</button></form>`;

module.exports = { layout, home, formProducteur, formAcheteur, connexion, merci, suivi, catalogue, produit,
  adminList, adminDossier, identifiants, prodDash, produitForm, prodProduits, prodOffres, prodInteresses,
  acheteurDash, convList, thread, profil, esc,
  devHub, devPage, annuaireListe, annuaireForm, adminAnnuaire, mesDemandes, adminDemandes };
