const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cfg = require('./config');
const db = require('./db');
const v = require('./views');
const { sendMail } = require('./mailer');

const app = express();
const PUB_UP = path.join(__dirname, 'public', 'uploads');   // images produits (publiques)
const PRIV = path.join(__dirname, 'private', 'docs');       // documents & preuves (privés)
[PUB_UP, PRIV].forEach(d => fs.mkdirSync(d, { recursive: true }));

// ---------- Upload ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, file.fieldname === 'image' ? PUB_UP : PRIV),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
      cb(null, Date.now() + '-' + crypto.randomBytes(5).toString('hex') + ext);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(path.extname(file.originalname).toLowerCase()))
});
const docFields = upload.fields(['rccm', 'ifu', 'sanitaire', 'autre', 'preuve'].map(name => ({ name, maxCount: 1 })));
const removeFiles = files => Object.values(files || {}).flat().forEach(f => fs.unlink(f.path, () => {}));

// ---------- Middleware ----------
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => { /* journal-pages */ res.on('finish', () => console.log(new Date().toISOString().slice(11, 19), req.method, req.originalUrl, res.statusCode)); next(); });
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use(session({ secret: cfg.SESSION_SECRET, resave: false, saveUninitialized: false, cookie: { maxAge: 8 * 3600 * 1000 } }));

const flash = (req, type, msg) => { req.session.flash = { type, msg }; };
function page(req, res, title, body, status = 200) {
  const f = req.session.flash; delete req.session.flash;
  res.status(status).send(v.layout(title, body, req.session.user, f));
}
const need = role => (req, res, next) => {
  if (!req.session.user) { flash(req, 'err', 'Veuillez vous connecter.'); return res.redirect('/connexion'); }
  if (req.session.user.role !== role) return page(req, res, 'Accès refusé', '<h1>Accès refusé</h1>', 403);
  next();
};
const myProd = req => db.get('SELECT * FROM producteurs WHERE user_id=?', [req.session.user.id]);
const myAch = req => db.get('SELECT * FROM acheteurs WHERE user_id=?', [req.session.user.id]);
const today = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

// ---------- Pages publiques ----------
app.get('/entree', (req, res) => res.sendFile(__dirname + '/public/entree.html'));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path !== '/') return next();
  if (req.query.entre) req.session.entre = true;
  return req.session.entre ? next() : res.redirect('/entree');
});
app.get('/', (req, res) => page(req, res, 'Accueil', v.home({
  p: db.get("SELECT COUNT(*) c FROM producteurs WHERE statut='valide'").c,
  pr: db.get("SELECT COUNT(*) c FROM produits p JOIN producteurs pr ON pr.id=p.producteur_id WHERE p.actif=1 AND pr.statut='valide'").c,
  a: db.get('SELECT COUNT(*) c FROM acheteurs').c
})));

app.get('/catalogue', (req, res) => {
  const q = (req.query.q || '').trim(), cat = (req.query.categorie || '').trim();
  let sql = `SELECT p.*, pr.entreprise, pr.ville FROM produits p JOIN producteurs pr ON pr.id=p.producteur_id WHERE p.actif=1 AND pr.statut='valide'`;
  const params = [];
  if (q) { sql += ' AND (p.nom LIKE ? OR p.description LIKE ?)'; params.push('%' + q + '%', '%' + q + '%'); }
  if (cat) { sql += ' AND p.categorie=?'; params.push(cat); }
  page(req, res, 'Catalogue', v.catalogue(db.all(sql + ' ORDER BY p.id DESC', params), q, cat));
});

app.get('/produit/:id', (req, res) => {
  const p = db.get(`SELECT p.*, pr.entreprise, pr.ville FROM produits p JOIN producteurs pr ON pr.id=p.producteur_id WHERE p.id=? AND p.actif=1 AND pr.statut='valide'`, [req.params.id]);
  if (!p) return page(req, res, 'Introuvable', '<h1>Produit introuvable</h1>', 404);
  let interested = false;
  if (req.session.user && req.session.user.role === 'acheteur') {
    const A = myAch(req);
    interested = !!(A && db.get('SELECT id FROM interets WHERE produit_id=? AND acheteur_id=?', [p.id, A.id]));
  }
  page(req, res, p.nom, v.produit(p, req.session.user, interested));
});

require('./marche')(app, { db, v, cfg, page, need, flash, sendMail });
require('./parcours')(app, { db, v, page, need });
require('./commandes')(app, { db, v, cfg, page, need, flash, sendMail });
// ---------- Inscription producteur ----------
app.get('/inscription/producteur', (req, res) => page(req, res, 'Inscription producteur', v.formProducteur()));
app.post('/inscription/producteur', docFields, (req, res) => {
  const b = req.body, f = req.files || {};
  const fail = msg => { removeFiles(f); page(req, res, 'Inscription producteur', v.formProducteur(b, msg), 400); };
  const missing = ['entreprise', 'responsable', 'email', 'telephone', 'ville', 'reference'].some(k => !(b[k] || '').trim());
  if (missing) return fail('Veuillez remplir tous les champs obligatoires.');
  if (!f.rccm || !f.ifu || !f.sanitaire) return fail('Les documents RCCM, IFU et certificat sanitaire sont obligatoires (PDF/JPG/PNG, 5 Mo max).');
  if (!f.preuve) return fail('La preuve de paiement est obligatoire.');
  if (!b.accepte) return fail('Vous devez confirmer le paiement des frais d\'étude.');
  const email = b.email.trim().toLowerCase();
  if (db.get("SELECT id FROM producteurs WHERE email=? AND statut!='rejete'", [email]) || db.get('SELECT id FROM users WHERE email=?', [email]))
    return fail('Un dossier ou un compte existe déjà avec cet e-mail.');
  const id = db.run(`INSERT INTO producteurs(entreprise,responsable,email,telephone,ville,categorie,description,operateur,reference_paiement,preuve_path)
    VALUES(?,?,?,?,?,?,?,?,?,?)`, [b.entreprise.trim(), b.responsable.trim(), email, b.telephone.trim(), b.ville.trim(), b.categorie, b.description, b.operateur, b.reference.trim(), f.preuve[0].filename]);
  [['rccm', 'RCCM'], ['ifu', 'IFU'], ['sanitaire', 'Certificat sanitaire'], ['autre', 'Autre document']].forEach(([k, label]) => {
    if (f[k]) db.run('INSERT INTO documents(producteur_id,type,filename) VALUES(?,?,?)', [id, label, f[k][0].filename]);
  });
  sendMail({ to: email, subject: `${cfg.APP_NAME} : dossier reçu`, text: `Bonjour ${b.responsable}, nous avons bien reçu votre dossier et votre preuve de paiement. Vous serez informé après étude.` });
  sendMail({ to: cfg.ORG_EMAIL, subject: 'Nouveau dossier producteur', text: `Nouveau dossier : ${b.entreprise} (${email}). Paiement déclaré via ${b.operateur}, réf. ${b.reference}.` });
  res.redirect('/dossier/merci');
});
app.get('/dossier/merci', (req, res) => page(req, res, 'Dossier envoyé', v.merci()));

app.get('/suivi', (req, res) => {
  const email = (req.query.email || '').trim().toLowerCase();
  const r = email ? (db.get('SELECT entreprise,statut,paiement_statut,motif_rejet FROM producteurs WHERE email=? ORDER BY id DESC', [email]) || false) : null;
  page(req, res, 'Suivi de dossier', v.suivi(r, email));
});

// ---------- Inscription acheteur ----------
app.get('/inscription/acheteur', (req, res) => page(req, res, 'Inscription acheteur', v.formAcheteur()));
app.post('/inscription/acheteur', (req, res) => {
  const b = req.body;
  const fail = msg => page(req, res, 'Inscription acheteur', v.formAcheteur(b, msg), 400);
  if (['entreprise', 'nom', 'email', 'telephone', 'ville'].some(k => !(b[k] || '').trim()) || (b.password || '').length < 6)
    return fail('Veuillez remplir tous les champs (mot de passe : 6 caractères minimum).');
  const email = b.email.trim().toLowerCase();
  if (db.get('SELECT id FROM users WHERE email=?', [email])) return fail('Cet e-mail est déjà utilisé.');
  const uid = db.run('INSERT INTO users(email,password_hash,role,nom) VALUES(?,?,?,?)', [email, bcrypt.hashSync(b.password, 10), 'acheteur', b.nom.trim()]);
  db.run('INSERT INTO acheteurs(user_id,entreprise,type,ville,telephone,description) VALUES(?,?,?,?,?,?)', [uid, b.entreprise.trim(), b.type, b.ville.trim(), b.telephone.trim(), b.description]);
  req.session.user = { id: uid, role: 'acheteur', nom: b.nom.trim(), email };
  flash(req, 'ok', 'Compte créé. Bienvenue !');
  res.redirect('/acheteur');
});

// ---------- Connexion ----------
app.get('/connexion', (req, res) => page(req, res, 'Connexion', v.connexion()));
app.post('/connexion', (req, res) => {
  const u = db.get('SELECT * FROM users WHERE email=?', [(req.body.email || '').trim().toLowerCase()]);
  if (!u || !bcrypt.compareSync(req.body.password || '', u.password_hash)) {
    flash(req, 'err', 'Identifiant ou mot de passe incorrect.'); return res.redirect('/connexion');
  }
  req.session.user = { id: u.id, role: u.role, nom: u.nom, email: u.email };
  res.redirect(u.role === 'admin' ? '/admin' : '/' + u.role);
});
app.get('/deconnexion', (req, res) => req.session.destroy(() => res.redirect('/')));

// ---------- Administration ----------
app.get('/admin', need('admin'), (req, res) => {
  const statut = ['valide', 'rejete'].includes(req.query.statut) ? req.query.statut : 'en_attente';
  const counts = {};
  db.all('SELECT statut, COUNT(*) c FROM producteurs GROUP BY statut').forEach(r => { counts[r.statut] = r.c; });
  page(req, res, 'Administration', v.adminList(db.all('SELECT * FROM producteurs WHERE statut=? ORDER BY id DESC', [statut]), statut, counts));
});
app.get('/admin/dossier/:id', need('admin'), (req, res) => {
  const d = db.get('SELECT * FROM producteurs WHERE id=?', [req.params.id]);
  if (!d) return res.redirect('/admin');
  page(req, res, 'Dossier', v.adminDossier(d, db.all('SELECT * FROM documents WHERE producteur_id=?', [d.id])));
});
app.get('/admin/fichier/:name', need('admin'), (req, res) => res.sendFile(path.join(PRIV, path.basename(req.params.name))));
app.post('/admin/dossier/:id/valider', need('admin'), (req, res) => {
  const d = db.get("SELECT * FROM producteurs WHERE id=? AND statut='en_attente'", [req.params.id]);
  if (!d || !req.body.paiement_ok) { flash(req, 'err', 'Validation impossible.'); return res.redirect('/admin'); }
  if (db.get('SELECT id FROM users WHERE email=?', [d.email])) { flash(req, 'err', 'Un compte existe déjà avec cet e-mail.'); return res.redirect('/admin/dossier/' + d.id); }
  const pwd = crypto.randomBytes(6).toString('base64url');
  const uid = db.run('INSERT INTO users(email,password_hash,role,nom) VALUES(?,?,?,?)', [d.email, bcrypt.hashSync(pwd, 10), 'producteur', d.responsable]);
  db.run("UPDATE producteurs SET statut='valide', paiement_statut='confirme', user_id=?, validated_at=? WHERE id=?", [uid, today(), d.id]);
  sendMail({ to: d.email, subject: `${cfg.APP_NAME} : dossier validé`, text: `Bonjour ${d.responsable},\n\nVotre dossier ${d.entreprise} est validé.\nIdentifiant : ${d.email}\nMot de passe : ${pwd}\n\nChangez votre mot de passe dès la première connexion.\n${cfg.ORG_NAME} — ${cfg.ORG_EMAIL}` });
  page(req, res, 'Identifiants', v.identifiants(d, pwd));
});
app.post('/admin/dossier/:id/rejeter', need('admin'), (req, res) => {
  const d = db.get("SELECT * FROM producteurs WHERE id=? AND statut='en_attente'", [req.params.id]);
  const motif = (req.body.motif || '').trim();
  if (!d || !motif) { flash(req, 'err', 'Indiquez un motif.'); return res.redirect('/admin'); }
  db.run("UPDATE producteurs SET statut='rejete', motif_rejet=? WHERE id=?", [motif, d.id]);
  sendMail({ to: d.email, subject: `${cfg.APP_NAME} : dossier non retenu`, text: `Bonjour ${d.responsable}, votre dossier n'a pas pu être validé.\nMotif : ${motif}\nContact : ${cfg.ORG_EMAIL}` });
  flash(req, 'ok', 'Dossier rejeté.'); res.redirect('/admin');
});

// ---------- Espace producteur ----------
const P = need('producteur');
app.get('/producteur', P, (req, res) => {
  const pr = myProd(req);
  const c = sql => db.get(sql, [pr.id]).c;
  page(req, res, 'Mon espace', v.prodDash(pr, {
    produits: c('SELECT COUNT(*) c FROM produits WHERE producteur_id=?'),
    offres: c("SELECT COUNT(*) c FROM offres o JOIN produits p ON p.id=o.produit_id WHERE p.producteur_id=? AND o.statut='en_attente'"),
    acquis: c("SELECT COUNT(*) c FROM offres o JOIN produits p ON p.id=o.produit_id WHERE p.producteur_id=? AND o.statut='acceptee'"),
    interesses: c('SELECT COUNT(*) c FROM interets i JOIN produits p ON p.id=i.produit_id WHERE p.producteur_id=?')
  }));
});
app.get('/producteur/produits', P, (req, res) => page(req, res, 'Mes produits', v.prodProduits(db.all('SELECT * FROM produits WHERE producteur_id=? ORDER BY id DESC', [myProd(req).id]))));
app.post('/producteur/produits', P, upload.single('image'), (req, res) => {
  const b = req.body, prix = parseInt(b.prix, 10);
  if (!(b.nom || '').trim() || !(prix > 0) || !(b.delai || '').trim()) {
    if (req.file) fs.unlink(req.file.path, () => {});
    flash(req, 'err', 'Nom, prix et délai de livraison sont obligatoires.'); return res.redirect('/producteur/produits');
  }
  db.run('INSERT INTO produits(producteur_id,nom,description,categorie,prix,unite,delai_livraison,image_path) VALUES(?,?,?,?,?,?,?,?)',
    [myProd(req).id, b.nom.trim(), b.description, b.categorie, prix, b.unite, b.delai.trim(), req.file ? '/uploads/' + req.file.filename : null]);
  flash(req, 'ok', 'Produit publié.'); res.redirect('/producteur/produits');
});
const ownProduct = req => db.get('SELECT * FROM produits WHERE id=? AND producteur_id=?', [req.params.id, myProd(req).id]);
app.get('/producteur/produits/:id/modifier', P, (req, res) => {
  const p = ownProduct(req); if (!p) return res.redirect('/producteur/produits');
  page(req, res, 'Modifier', `<a href="/producteur/produits">← Produits</a><h1>Modifier le produit</h1>` + v.produitForm(p, `/producteur/produits/${p.id}/modifier`));
});
app.post('/producteur/produits/:id/modifier', P, upload.single('image'), (req, res) => {
  const p = ownProduct(req); if (!p) return res.redirect('/producteur/produits');
  const b = req.body, prix = parseInt(b.prix, 10);
  if (!(b.nom || '').trim() || !(prix > 0) || !(b.delai || '').trim()) { flash(req, 'err', 'Champs obligatoires manquants.'); return res.redirect(`/producteur/produits/${p.id}/modifier`); }
  db.run('UPDATE produits SET nom=?,description=?,categorie=?,prix=?,unite=?,delai_livraison=?,image_path=? WHERE id=?',
    [b.nom.trim(), b.description, b.categorie, prix, b.unite, b.delai.trim(), req.file ? '/uploads/' + req.file.filename : p.image_path, p.id]);
  flash(req, 'ok', 'Produit mis à jour.'); res.redirect('/producteur/produits');
});
app.post('/producteur/produits/:id/basculer', P, (req, res) => {
  const p = ownProduct(req); if (p) db.run('UPDATE produits SET actif=? WHERE id=?', [p.actif ? 0 : 1, p.id]);
  res.redirect('/producteur/produits');
});
app.get('/producteur/offres', P, (req, res) => page(req, res, 'Offres', v.prodOffres(db.all(
  `SELECT o.*, p.nom produit, p.unite, a.entreprise acheteur, a.type, a.ville FROM offres o JOIN produits p ON p.id=o.produit_id
   JOIN acheteurs a ON a.id=o.acheteur_id WHERE p.producteur_id=? ORDER BY o.id DESC`, [myProd(req).id]))));
app.post('/producteur/offres/:id/:action', P, (req, res) => {
  const o = db.get('SELECT o.id FROM offres o JOIN produits p ON p.id=o.produit_id WHERE o.id=? AND p.producteur_id=?', [req.params.id, myProd(req).id]);
  if (o && ['accepter', 'refuser'].includes(req.params.action))
    db.run('UPDATE offres SET statut=? WHERE id=?', [req.params.action === 'accepter' ? 'acceptee' : 'refusee', o.id]);
  res.redirect('/producteur/offres');
});
app.get('/producteur/interesses', P, (req, res) => page(req, res, 'Intéressés', v.prodInteresses(db.all(
  `SELECT i.created_at, p.nom produit, a.id acheteur_id, a.entreprise, a.type, a.ville FROM interets i JOIN produits p ON p.id=i.produit_id
   JOIN acheteurs a ON a.id=i.acheteur_id WHERE p.producteur_id=? ORDER BY i.id DESC`, [myProd(req).id]))));
app.get('/producteur/profil', P, (req, res) => page(req, res, 'Mot de passe', v.profil()));
app.post('/producteur/profil', P, changePassword('/producteur'));

function changePassword(redirectTo) {
  return (req, res) => {
    const u = db.get('SELECT * FROM users WHERE id=?', [req.session.user.id]);
    if (!bcrypt.compareSync(req.body.ancien || '', u.password_hash) || (req.body.nouveau || '').length < 6) {
      flash(req, 'err', 'Mot de passe actuel incorrect ou nouveau trop court.'); return res.redirect(req.originalUrl);
    }
    db.run('UPDATE users SET password_hash=? WHERE id=?', [bcrypt.hashSync(req.body.nouveau, 10), u.id]);
    flash(req, 'ok', 'Mot de passe modifié.'); res.redirect(redirectTo);
  };
}

// ---------- Messagerie producteur ----------
const contactsOfProd = pid => db.all(`SELECT id, entreprise, type || ' · ' || ville AS sous FROM acheteurs WHERE id IN (
  SELECT acheteur_id FROM messages WHERE producteur_id=? UNION
  SELECT i.acheteur_id FROM interets i JOIN produits pr ON pr.id=i.produit_id WHERE pr.producteur_id=? UNION
  SELECT o.acheteur_id FROM offres o JOIN produits pr ON pr.id=o.produit_id WHERE pr.producteur_id=?)`, [pid, pid, pid]);
app.get('/producteur/messages', P, (req, res) => page(req, res, 'Messages', v.convList('Messages', contactsOfProd(myProd(req).id), '/producteur/messages')));
app.get('/producteur/messages/:aid', P, (req, res) => {
  const pid = myProd(req).id, a = db.get('SELECT id, entreprise FROM acheteurs WHERE id=?', [req.params.aid]);
  if (!a) return res.redirect('/producteur/messages');
  page(req, res, 'Messages', v.thread(a.entreprise, db.all('SELECT * FROM messages WHERE producteur_id=? AND acheteur_id=? ORDER BY id', [pid, a.id]), 'producteur', `/producteur/messages/${a.id}`, '/producteur/messages'));
});
app.post('/producteur/messages/:aid', P, (req, res) => {
  const pid = myProd(req).id, a = db.get('SELECT id FROM acheteurs WHERE id=?', [req.params.aid]);
  if (a && (req.body.contenu || '').trim()) db.run('INSERT INTO messages(producteur_id,acheteur_id,from_role,contenu) VALUES(?,?,?,?)', [pid, a.id, 'producteur', req.body.contenu.trim()]);
  res.redirect('/producteur/messages/' + req.params.aid);
});

// ---------- Espace acheteur ----------
const A = need('acheteur');
app.get('/acheteur', A, (req, res) => {
  const a = myAch(req);
  page(req, res, 'Mon espace', v.acheteurDash(a,
    db.all(`SELECT o.*, p.nom produit, pr.entreprise FROM offres o JOIN produits p ON p.id=o.produit_id JOIN producteurs pr ON pr.id=p.producteur_id WHERE o.acheteur_id=? ORDER BY o.id DESC`, [a.id]),
    db.all(`SELECT i.produit_id, p.nom produit, pr.entreprise FROM interets i JOIN produits p ON p.id=i.produit_id JOIN producteurs pr ON pr.id=p.producteur_id WHERE i.acheteur_id=? ORDER BY i.id DESC`, [a.id])));
});
app.post('/acheteur/interet/:id', A, (req, res) => {
  const p = db.get("SELECT p.id FROM produits p JOIN producteurs pr ON pr.id=p.producteur_id WHERE p.id=? AND p.actif=1 AND pr.statut='valide'", [req.params.id]);
  if (p) { db.run('INSERT OR IGNORE INTO interets(produit_id,acheteur_id) VALUES(?,?)', [p.id, myAch(req).id]); flash(req, 'ok', 'Intérêt enregistré : le producteur est informé.'); }
  res.redirect('/produit/' + req.params.id);
});
app.post('/acheteur/offre/:id', A, (req, res) => {
  const p = db.get("SELECT p.*, pr.email FROM produits p JOIN producteurs pr ON pr.id=p.producteur_id WHERE p.id=? AND p.actif=1 AND pr.statut='valide'", [req.params.id]);
  const q = parseInt(req.body.quantite, 10), prix = parseInt(req.body.prix, 10);
  if (!p || !(q > 0) || !(prix > 0)) { flash(req, 'err', 'Offre invalide.'); return res.redirect('/produit/' + req.params.id); }
  const a = myAch(req);
  db.run('INSERT OR IGNORE INTO interets(produit_id,acheteur_id) VALUES(?,?)', [p.id, a.id]);
  db.run('INSERT INTO offres(produit_id,acheteur_id,quantite,prix_propose,message) VALUES(?,?,?,?,?)', [p.id, a.id, q, prix, req.body.message]);
  sendMail({ to: p.email, subject: `${cfg.APP_NAME} : nouvelle offre`, text: `${a.entreprise} propose ${q} ${p.unite} de "${p.nom}" à ${prix} FCFA/${p.unite}. Connectez-vous pour répondre.` });
  flash(req, 'ok', 'Offre envoyée au producteur.'); res.redirect('/acheteur');
});
app.get('/acheteur/profil', A, (req, res) => page(req, res, 'Mot de passe', v.profil()));
app.post('/acheteur/profil', A, changePassword('/acheteur'));

const contactsOfAch = aid => db.all(`SELECT id, entreprise, ville AS sous FROM producteurs WHERE statut='valide' AND id IN (
  SELECT producteur_id FROM messages WHERE acheteur_id=? UNION
  SELECT pr.producteur_id FROM interets i JOIN produits pr ON pr.id=i.produit_id WHERE i.acheteur_id=? UNION
  SELECT pr.producteur_id FROM offres o JOIN produits pr ON pr.id=o.produit_id WHERE o.acheteur_id=?)`, [aid, aid, aid]);
app.get('/acheteur/messages', A, (req, res) => page(req, res, 'Messages', v.convList('Messages', contactsOfAch(myAch(req).id), '/acheteur/messages')));
app.get('/acheteur/messages/:pid', A, (req, res) => {
  const p = db.get("SELECT id, entreprise FROM producteurs WHERE id=? AND statut='valide'", [req.params.pid]);
  if (!p) return res.redirect('/acheteur/messages');
  page(req, res, 'Messages', v.thread(p.entreprise, db.all('SELECT * FROM messages WHERE producteur_id=? AND acheteur_id=? ORDER BY id', [p.id, myAch(req).id]), 'acheteur', `/acheteur/messages/${p.id}`, '/acheteur/messages'));
});
app.post('/acheteur/messages/:pid', A, (req, res) => {
  const p = db.get("SELECT id, email, entreprise FROM producteurs WHERE id=? AND statut='valide'", [req.params.pid]);
  if (p && (req.body.contenu || '').trim()) {
    const a = myAch(req);
    db.run('INSERT INTO messages(producteur_id,acheteur_id,from_role,contenu) VALUES(?,?,?,?)', [p.id, a.id, 'acheteur', req.body.contenu.trim()]);
    sendMail({ to: p.email, subject: `${cfg.APP_NAME} : nouveau message`, text: `${a.entreprise} vous a écrit. Connectez-vous pour répondre.` });
  }
  res.redirect('/acheteur/messages/' + req.params.pid);
});

// ---------- Développement : partenaires, distributeurs, investisseurs ----------
const DEV = cfg.DEV_TYPES;
const structuresOf = type => db.all('SELECT * FROM annuaire WHERE type=? AND actif=1 ORDER BY nom', [type]);
const buyersForDistribution = () => db.all("SELECT id, entreprise, type, ville FROM acheteurs WHERE type IN ('Grossiste','Redistributeur','Supermarché') ORDER BY id DESC");

app.get('/producteur/developpement', P, (req, res) => page(req, res, 'Développer mon entreprise', v.devHub()));
app.get('/producteur/developpement/:type', P, (req, res) => {
  const type = req.params.type;
  if (!DEV[type]) return res.redirect('/producteur/developpement');
  page(req, res, DEV[type].titre, v.devPage(type, structuresOf(type), type === 'distributeur' ? buyersForDistribution() : []));
});
app.post('/producteur/developpement/:type', P, (req, res) => {
  const type = req.params.type, b = req.body, pr = myProd(req);
  if (!DEV[type]) return res.redirect('/producteur/developpement');
  const ids = [].concat(b.structures || []).map(Number);
  const valid = structuresOf(type).filter(s => ids.includes(s.id));
  const fail = msg => page(req, res, DEV[type].titre, v.devPage(type, structuresOf(type), type === 'distributeur' ? buyersForDistribution() : [], b, msg), 400);
  if (!(b.titre || '').trim() || !(b.message || '').trim()) return fail('L\'objet et la description sont obligatoires.');
  if (!valid.length) return fail('Sélectionnez au moins une structure.');
  const did = db.run('INSERT INTO demandes(producteur_id,type,titre,message,montant,part_capital) VALUES(?,?,?,?,?,?)',
    [pr.id, type, b.titre.trim(), b.message.trim(), parseInt(b.montant, 10) || null, parseInt(b.part, 10) || null]);
  valid.forEach(s => db.run('INSERT INTO envois(demande_id,structure_id) VALUES(?,?)', [did, s.id]));
  sendMail({ to: cfg.ORG_EMAIL, subject: 'Nouvelle demande de développement', text: `${pr.entreprise} a envoyé une demande (${DEV[type].titre}) vers ${valid.length} structure(s). À transmettre depuis /admin/demandes.` });
  flash(req, 'ok', `Demande enregistrée pour ${valid.length} structure(s). ${cfg.ORG_NAME} la transmet et vous informe des réponses.`);
  res.redirect('/producteur/demandes');
});
app.get('/producteur/demandes', P, (req, res) => {
  const list = db.all('SELECT * FROM demandes WHERE producteur_id=? ORDER BY id DESC', [myProd(req).id]);
  list.forEach(d => { d.envois = db.all('SELECT e.*, a.nom FROM envois e JOIN annuaire a ON a.id=e.structure_id WHERE e.demande_id=?', [d.id]); });
  page(req, res, 'Mes demandes', v.mesDemandes(list));
});
app.get('/producteur/annuaire', P, (req, res) => {
  const type = DEV[req.query.type] ? req.query.type : '';
  page(req, res, 'Annuaire', v.annuaireListe(type ? db.all('SELECT * FROM annuaire WHERE actif=1 AND type=? ORDER BY nom', [type]) : db.all('SELECT * FROM annuaire WHERE actif=1 ORDER BY type, nom'), type));
});

// ---- Administration : demandes et annuaire
function transmissionText(e) {
  const lignes = [`Bonjour,`, ``, `${cfg.APP_NAME} (géré par ${cfg.ORG_NAME}) vous transmet une demande de l'entreprise « ${e.entreprise} » (${e.ville}, secteur : ${e.categorie}).`, ``,
    `Type de demande : ${(DEV[e.type] || {}).titre || e.type}`, `Objet : ${e.titre}`, ``, e.message];
  if (e.montant) lignes.push(``, `Montant recherché : ${Number(e.montant).toLocaleString('fr-FR')} FCFA`);
  if (e.part_capital) lignes.push(`Part du capital proposée : ${e.part_capital} %`);
  lignes.push(``, `Contact de l'entreprise : ${e.responsable} — ${e.p_email} — ${e.p_tel}`, ``, `Cordialement,`, `${cfg.ORG_NAME} — ${cfg.ORG_EMAIL}`);
  return lignes.join('\n');
}
const ENVOI_SQL = `SELECT e.*, a.nom structure, a.email s_email, a.telephone s_tel, d.titre, d.message, d.type, d.montant, d.part_capital, d.created_at d_date,
  pr.entreprise, pr.responsable, pr.email p_email, pr.telephone p_tel, pr.ville, pr.categorie
  FROM envois e JOIN annuaire a ON a.id=e.structure_id JOIN demandes d ON d.id=e.demande_id JOIN producteurs pr ON pr.id=d.producteur_id`;
app.get('/admin/demandes', need('admin'), (req, res) => {
  const statut = ['transmise', 'reponse'].includes(req.query.statut) ? req.query.statut : 'a_transmettre';
  const list = db.all(ENVOI_SQL + ' WHERE e.statut=? ORDER BY e.id DESC', [statut]);
  list.forEach(e => { e.texte = transmissionText(e); });
  page(req, res, 'Demandes', v.adminDemandes(list, statut));
});
app.post('/admin/envois/:id/transmettre', need('admin'), async (req, res) => {
  const e = db.get(ENVOI_SQL + " WHERE e.id=? AND e.statut='a_transmettre'", [req.params.id]);
  if (e) {
    if (e.s_email) await sendMail({ to: e.s_email, replyTo: e.p_email, subject: `${cfg.APP_NAME} : ${e.titre}`, text: transmissionText(e) });
    db.run("UPDATE envois SET statut='transmise', transmis_le=? WHERE id=?", [today(), e.id]);
    flash(req, 'ok', e.s_email ? 'Demande envoyée par e-mail (ou affichée en console si le SMTP n\'est pas configuré).' : 'Marquée comme transmise.');
  }
  res.redirect('/admin/demandes');
});
app.post('/admin/envois/:id/reponse', need('admin'), (req, res) => {
  if ((req.body.reponse || '').trim()) db.run("UPDATE envois SET statut='reponse', reponse=? WHERE id=?", [req.body.reponse.trim(), req.params.id]);
  res.redirect('/admin/demandes?statut=reponse');
});
app.get('/admin/annuaire', need('admin'), (req, res) => {
  const type = DEV[req.query.type] ? req.query.type : '';
  page(req, res, 'Annuaire', v.adminAnnuaire(type ? db.all('SELECT * FROM annuaire WHERE type=? ORDER BY nom', [type]) : db.all('SELECT * FROM annuaire ORDER BY type, nom'), type));
});
const annuaireFields = b => [b.nom.trim(), DEV[b.type] ? b.type : 'partenaire', b.description, (b.email || '').trim().toLowerCase(), b.telephone, b.site, b.adresse];
app.post('/admin/annuaire', need('admin'), (req, res) => {
  if (!(req.body.nom || '').trim()) { flash(req, 'err', 'Nom obligatoire.'); return res.redirect('/admin/annuaire'); }
  db.run('INSERT INTO annuaire(nom,type,description,email,telephone,site,adresse) VALUES(?,?,?,?,?,?,?)', annuaireFields(req.body));
  flash(req, 'ok', 'Structure ajoutée.'); res.redirect('/admin/annuaire');
});
app.get('/admin/annuaire/:id', need('admin'), (req, res) => {
  const s = db.get('SELECT * FROM annuaire WHERE id=?', [req.params.id]);
  if (!s) return res.redirect('/admin/annuaire');
  page(req, res, 'Modifier', `<a href="/admin/annuaire">← Annuaire</a><h1>Modifier la structure</h1>` + v.annuaireForm(s, `/admin/annuaire/${s.id}`));
});
app.post('/admin/annuaire/:id', need('admin'), (req, res) => {
  if (!(req.body.nom || '').trim()) { flash(req, 'err', 'Nom obligatoire.'); return res.redirect('/admin/annuaire'); }
  db.run('UPDATE annuaire SET nom=?,type=?,description=?,email=?,telephone=?,site=?,adresse=? WHERE id=?', [...annuaireFields(req.body), req.params.id]);
  flash(req, 'ok', 'Structure mise à jour.'); res.redirect('/admin/annuaire');
});
app.post('/admin/annuaire/:id/basculer', need('admin'), (req, res) => {
  const s = db.get('SELECT * FROM annuaire WHERE id=?', [req.params.id]);
  if (s) db.run('UPDATE annuaire SET actif=? WHERE id=?', [s.actif ? 0 : 1, s.id]);
  res.redirect('/admin/annuaire');
});

// ---------- Erreurs & démarrage ----------
require('./activation')(app, { db, v, cfg, page, need, flash, sendMail });
require('./financement')(app, { db, v, cfg, page, need, flash, sendMail });
app.use((err, req, res, next) => {
  console.error(err);
  page(req, res, 'Erreur', `<h1>Erreur</h1><p>${v.esc(err.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop volumineux (5 Mo max).' : 'Une erreur est survenue.')}</p>`, 500);
});

(async () => {
  await db.init();
  if (!db.get("SELECT id FROM users WHERE role='admin'")) {
    db.run('INSERT INTO users(email,password_hash,role,nom) VALUES(?,?,?,?)', [cfg.ADMIN_EMAIL.toLowerCase(), bcrypt.hashSync(cfg.ADMIN_PASSWORD, 10), 'admin', 'Administrateur']);
    console.log('Compte admin créé :', cfg.ADMIN_EMAIL);
  }
  if (!db.get('SELECT id FROM annuaire')) {
    require('./annuaire-seed').forEach(s => db.run('INSERT INTO annuaire(nom,type,description,site,email,telephone,adresse) VALUES(?,?,?,?,?,?,?)',
      [s.nom, s.type, s.description, s.site, s.email, s.telephone, s.adresse]));
    console.log('Annuaire initial chargé.');
  }
  app.listen(cfg.PORT, '0.0.0.0', () => console.log(`${cfg.APP_NAME} → http://localhost:${cfg.PORT}`));
})();
