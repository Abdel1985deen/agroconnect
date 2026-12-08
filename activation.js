const crypto = require('crypto'), bcrypt = require('bcryptjs');
const hash = t => crypto.createHash('sha256').update(t).digest('hex');

module.exports = (app, { db, v, cfg, page, need, flash, sendMail }) => {
  const e = v.esc;
  app.post('/admin/financements/:id', need('admin'), (req, res, next) => {
    if (req.body.statut !== 'valide') return next();
    const r = db.get('SELECT * FROM financements WHERE id=?', [req.params.id]);
    if (!r) return next();
    const d = JSON.parse(r.donnees), token = crypto.randomBytes(24).toString('hex');
    d.activation = hash(token);
    d.expire = Date.now() + 7 * 864e5;
    db.run('UPDATE financements SET statut=?, donnees=? WHERE id=?', ['valide', JSON.stringify(d), r.id]);
    const lien = `${req.protocol}://${req.get('host')}/activer/${token}`;
    const texte = `Votre demande FIN-${r.id} est validée. Vous devez ouvrir votre espace ${cfg.APP_NAME} sous 7 jours : ${lien}`;
    sendMail({ to: r.email, subject: `${cfg.APP_NAME} : ouvrez votre espace`, text: texte });
    page(req, res, 'Demande validée', `<div class="card"><h1>Demande validée ✅</h1><p>Envoyez ce lien à ${e(r.entreprise)} (${e(r.telephone)}) :</p><p style="word-break:break-all">${e(lien)}</p><a class="btn" href="https://wa.me/?text=${encodeURIComponent(texte)}">Envoyer par WhatsApp</a> <a class="btn2" href="/admin/financements">Retour</a></div>`);
  });

  const trouver = token => {
    try {
      return db.all("SELECT * FROM financements WHERE statut='valide'").find(r => {
        const d = JSON.parse(r.donnees);
        return d.activation === hash(token) && d.expire > Date.now();
      });
    } catch (err) { return null; }
  };
  const invalide = '<div class="card">Lien invalide, expiré ou déjà utilisé. Contactez-nous pour en recevoir un nouveau.</div>';
  const form = (r, err) => `<h1>Ouvrir l’espace de ${e(r.entreprise)}</h1>${err ? `<div class="flash err">${e(err)}</div>` : ''}
<form method="post" class="card"><p>Identifiant : <b>${e(r.email)}</b></p>
<label>Choisissez un mot de passe (8 caractères minimum)<input type="password" name="password" minlength="8" required></label>
<label>Confirmez le mot de passe<input type="password" name="confirm" minlength="8" required></label>
<button>Ouvrir mon espace</button></form>`;

  app.get('/activer/:token', (req, res) => {
    const r = trouver(req.params.token);
    page(req, res, 'Ouvrir mon espace', r ? form(r) : invalide);
  });
  app.post('/activer/:token', (req, res) => {
    const r = trouver(req.params.token);
    if (!r) return page(req, res, 'Lien invalide', invalide, 400);
    const { password = '', confirm = '' } = req.body;
    if (password.length < 8 || password !== confirm) return page(req, res, 'Ouvrir mon espace', form(r, 'Mots de passe trop courts ou différents.'), 400);
    const email = r.email.trim().toLowerCase();
    if (db.get('SELECT id FROM users WHERE email=?', [email])) {
      flash(req, 'ok', 'Vous avez déjà un compte avec cet e-mail : connectez-vous.');
      return res.redirect('/connexion');
    }
    const d = JSON.parse(r.donnees), f = JSON.parse(r.fichiers);
    const uid = db.run('INSERT INTO users(email,password_hash,role,nom) VALUES(?,?,?,?)', [email, bcrypt.hashSync(password, 10), 'producteur', d.gerant]);
    const ancien = db.get("SELECT id FROM producteurs WHERE email=? AND statut='en_attente'", [email]);
    const pid = ancien ? ancien.id : db.run('INSERT INTO producteurs(entreprise,responsable,email,telephone,ville,categorie,description) VALUES(?,?,?,?,?,?,?)',
      [d.entreprise, d.gerant, email, d.telephone, d.ville, '', d.produit]);
    db.run("UPDATE producteurs SET user_id=?, statut='valide', validated_at=datetime('now') WHERE id=?", [uid, pid]);
    [['rccm', 'RCCM'], ['ifu', 'IFU'], ['cip', 'Carte CIP'], ['licence', 'Licence de vente'], ['photo', 'Photo produit']]
      .forEach(([k, label]) => db.run('INSERT INTO documents(producteur_id,type,filename) VALUES(?,?,?)', [pid, label, f[k]]));
    delete d.activation;
    db.run('UPDATE financements SET donnees=? WHERE id=?', [JSON.stringify(d), r.id]);
    req.session.user = { id: uid, role: 'producteur', nom: d.gerant, email };
    flash(req, 'ok', 'Votre espace est ouvert. Bienvenue !');
    res.redirect('/producteur');
  });
};
