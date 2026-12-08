module.exports = (app, { db, v, cfg, page, need, flash, sendMail }) => {
  const e = v.esc, fcfa = n => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
  const tables = () => {
    db.run(`CREATE TABLE IF NOT EXISTS annonces(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, nom TEXT, email TEXT, telephone TEXT,
      ville TEXT, titre TEXT, details TEXT, montant INTEGER, statut TEXT DEFAULT 'en_attente', created_at TEXT DEFAULT (datetime('now')))`);
    db.run(`CREATE TABLE IF NOT EXISTS interets(id INTEGER PRIMARY KEY AUTOINCREMENT, annonce_id INTEGER, nom TEXT, email TEXT, telephone TEXT,
      message TEXT, statut TEXT DEFAULT 'en_attente', created_at TEXT DEFAULT (datetime('now')))`);
  };
  const TYPES = {
    partenaire: { url: '/partenaire', titre: 'Devenir partenaire de Agro Connect', nom: 'Nom de la structure', objet: 'Domaine d’activité', details: 'Votre proposition de partenariat', montant: 'Contribution envisagée (FCFA)' },
    achat: { url: '/acheter', titre: 'Publier une demande d’achat', nom: 'Nom ou entreprise', objet: 'Produit recherché', details: 'Qualité attendue et autres précisions', montant: 'Budget (FCFA)' },
    investissement: { url: '/investir', titre: 'Devenir investisseur', nom: 'Nom ou structure', objet: 'Secteur ou filière visée', details: 'Vos conditions et attentes', montant: 'Montant maximum à investir (FCFA)' }
  };
  const EXTRA = {
    partenaire: [['Type de partenaire', ['Entreprise', 'Institution', 'ONG', 'Banque / microfinance', 'Média', 'Autre']], ['Personne à contacter'], ['Fonction']],
    achat: [['Type d’acheteur', ['Grossiste', 'Supermarché', 'Revendeur', 'Restaurant / hôtel', 'Particulier']], ['Quantité souhaitée'], ['Fréquence', ['Une seule fois', 'Chaque semaine', 'Chaque mois']], ['Lieu de livraison'], ['Délai souhaité']],
    investissement: [['Type d’investisseur', ['Particulier', 'Entreprise', 'Fonds d’investissement', 'Institution', 'Diaspora']], ['Mode d’investissement', ['Prise de participation', 'Prêt', 'Partenariat', 'À discuter']], ['Durée envisagée'], ['Expérience en investissement', ['Débutant', 'Quelques projets', 'Expérimenté']]]
  };
  const champ = ([label, liste], i) => '<label>' + label + ' *' + (liste ? '<select name="x' + i + '" required><option value="">Choisir…</option>' + liste.map(o => '<option>' + o + '</option>').join('') + '</select>' : '<input name="x' + i + '" maxlength="150" required>') + '</label>';
  const input = (label, name, type = 'text', req = true) => `<label>${label}${req ? ' *' : ''}<input name="${name}" type="${type}" ${type === 'number' ? 'min="0"' : 'maxlength="150"'} ${req ? 'required' : ''}></label>`;
  const zone = (label, name) => `<label>${label} *<textarea name="${name}" rows="4" maxlength="1500" required></textarea></label>`;
  const contacts = nom => input(nom, 'nom') + input('E-mail', 'email', 'email') + input('Téléphone / WhatsApp', 'telephone', 'tel');
  const accord = '<label><input type="checkbox" name="accepte" required> J’accepte que mes informations soient utilisées pour la mise en relation *</label>';
  const lire = (b, noms) => noms.map(n => String(b[n] || '').trim().slice(0, 1500));
  const merci = (req, res) => page(req, res, 'Envoyé', '<div class="card"><h1>Bien reçu ✅</h1><p>Notre équipe vérifie et vous contacte.</p><a class="btn" href="/catalogue">Voir le catalogue</a></div>');

  for (const [type, t] of Object.entries(TYPES)) {
    app.get(t.url, (req, res) => page(req, res, t.titre, `<h1>${t.titre}</h1>
${type === 'partenaire' ? '' : type === 'achat' ? '<p>Vous pouvez aussi <a href="/inscription/acheteur">créer un compte acheteur</a>.</p>' : '<div class="card pay">Cette demande n’est ni un placement ni un engagement. Aucun argent n’est collecté sur ce site.</div>'}
<form method="post" class="card">${contacts(t.nom)}${input('Ville / pays', 'ville')}${input(t.objet, 'titre')}${EXTRA[type].map(champ).join('')}${zone(t.details, 'details')}${input(t.montant, 'montant', 'number', type === 'investissement')}${accord}<button>Envoyer</button></form>`));
    app.post(t.url, (req, res) => {
      const val = lire(req.body, ['nom', 'email', 'telephone', 'ville', 'titre', 'details']);
      if (val.some(x => !x) || !req.body.accepte) { flash(req, 'err', 'Remplissez tous les champs obligatoires.'); return res.redirect(t.url); }
      val[5] = EXTRA[type].map(([label], i) => label + ' : ' + String(req.body['x' + i] || '').slice(0, 150)).join(' | ') + ' | ' + val[5];
      tables();
      db.run('INSERT INTO annonces(type,nom,email,telephone,ville,titre,details,montant) VALUES(?,?,?,?,?,?,?,?)', [type, ...val, Number(req.body.montant) || 0]);
      sendMail({ to: cfg.ORG_EMAIL, subject: 'Nouvelle annonce à valider', text: `${t.titre} : ${val[0]}` });
      merci(req, res);
    });
  }

  const carte = a => `<div class="card"><b>${e(a.titre)}</b> · ${e(a.ville)}<br><small>${e(a.details)}</small>${a.montant ? `<br><span class="prix">${fcfa(a.montant)}</span>` : ''}<br><a class="btn2" href="/interet/${a.id}">Je suis intéressé</a></div>`;
  app.get('/catalogue', (req, res, next) => {
    tables();
    const liste = type => db.all("SELECT * FROM annonces WHERE type=? AND statut='publiee' ORDER BY id DESC", [type]).map(carte).join('') || '<p>Rien pour le moment.</p>';
    const bloc = `<h2>🛒 Demandes des acheteurs</h2><a class="btn" href="/acheter">Publier ma demande</a>${liste('achat')}<h2>💼 Offres des investisseurs</h2><a class="btn" href="/investir">Devenir investisseur</a>${liste('investissement')}`;
    const send = res.send.bind(res);
    res.send = html => send(String(html).replace('</main>', () => bloc + '</main>'));
    next();
  });

  const publiee = id => { tables(); return db.get("SELECT * FROM annonces WHERE id=? AND statut='publiee'", [id]); };
  app.get('/interet/:id', (req, res) => {
    const a = publiee(req.params.id);
    if (!a) return res.redirect('/catalogue');
    page(req, res, 'Mise en relation', `<h1>${e(a.titre)}</h1><form method="post" class="card">${contacts('Nom ou entreprise')}${zone('Votre proposition', 'message')}${accord}<button>Demander la mise en relation</button></form>`);
  });
  app.post('/interet/:id', (req, res) => {
    const a = publiee(req.params.id), val = lire(req.body, ['nom', 'email', 'telephone', 'message']);
    if (!a || val.some(x => !x) || !req.body.accepte) return res.redirect('/catalogue');
    db.run('INSERT INTO interets(annonce_id,nom,email,telephone,message) VALUES(?,?,?,?,?)', [a.id, ...val]);
    sendMail({ to: cfg.ORG_EMAIL, subject: 'Demande de mise en relation', text: `${val[0]} → ${a.titre}` });
    merci(req, res);
  });

  const bouton = (url, valeur, label) => `<form method="post" action="${url}" style="display:inline"><button name="statut" value="${valeur}">${label}</button></form>`;
  const qui = x => `${e(x.nom)} · ${e(x.telephone)} · ${e(x.email)}`;
  app.get('/admin/relations', need('admin'), (req, res) => {
    tables();
    let fin = [];
    try { fin = db.all("SELECT id, entreprise, donnees FROM financements WHERE statut='valide'"); } catch (err) {}
    const annonces = db.all("SELECT * FROM annonces WHERE statut!='retiree' ORDER BY id DESC").map(a => {
      const ok = a.type === 'investissement' ? fin.filter(f => Number(JSON.parse(f.donnees).montant) <= a.montant) : [];
      return `<div class="card"><b>${a.type} : ${e(a.titre)}</b> <span class="badge">${a.statut}</span><br>${qui(a)}<br><small>${e(a.details)}</small>
${ok.length ? `<br><small>Financements compatibles (montant) : ${ok.map(f => `<a href="/admin/financements/${f.id}">FIN-${f.id} ${e(f.entreprise)}</a>`).join(', ')}</small>` : ''}<br>
${a.statut === 'en_attente' ? bouton('/admin/annonces/' + a.id, 'publiee', 'Publier') : ''}${bouton('/admin/annonces/' + a.id, 'retiree', 'Retirer')}</div>`;
    }).join('');
    const liens = db.all("SELECT i.*, a.titre, a.nom AS a_nom, a.telephone AS a_tel, a.email AS a_email FROM interets i JOIN annonces a ON a.id=i.annonce_id WHERE i.statut='en_attente'")
      .map(i => `<div class="card"><b>${e(i.titre)}</b><br>Intéressé : ${qui(i)}<br>Auteur : ${qui({ nom: i.a_nom, telephone: i.a_tel, email: i.a_email })}<br><small>${e(i.message)}</small><br>${bouton('/admin/interets/' + i.id, 'traitee', 'Mise en relation faite')}</div>`).join('');
    page(req, res, 'Relations', `<h1>Relations</h1><h2>À mettre en relation</h2>${liens || '<p>Aucune.</p>'}<h2>Annonces</h2>${annonces || '<p>Aucune.</p>'}`);
  });
  app.post('/admin/annonces/:id', need('admin'), (req, res) => {
    if (['publiee', 'retiree'].includes(req.body.statut)) db.run('UPDATE annonces SET statut=? WHERE id=?', [req.body.statut, req.params.id]);
    res.redirect('/admin/relations');
  });
  app.post('/admin/interets/:id', need('admin'), (req, res) => {
    db.run("UPDATE interets SET statut='traitee' WHERE id=?", [req.params.id]);
    res.redirect('/admin/relations');
  });
};
