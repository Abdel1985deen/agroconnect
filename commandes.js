const crypto = require('crypto');

module.exports = (app, { db, v, cfg, page, need, flash, sendMail }) => {
  const e = v.esc, fc = n => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
  const csvx = require('./csvmagasin')({ app, db, e, flash, page });
  const TAUX_B2B = (Number(process.env.COMMISSION_B2B) || 1.1) / 100;
  const TVA = (process.env.TVA_TAUX === undefined ? 18 : Number(process.env.TVA_TAUX)) / 100;
  const EXO = (process.env.TVA_EXONEREES || '').split(',').map(x => x.trim()).filter(Boolean);
  const tvaDe = ht => Math.round(ht * TVA);
  const TAUX_SUPER = 0.0075;
  const jeton = () => crypto.randomBytes(12).toString('hex');
  const ST = { a_payer: 'À payer', paiement_declare: 'Paiement à vérifier', payee: 'Payée', livree: 'Livrée', en_attente: 'En attente du supermarché', confirmee: 'Confirmée', annulee: 'Annulée' };
  let amorce = false;
  const tables = () => {
    db.run(`CREATE TABLE IF NOT EXISTS commandes(id INTEGER PRIMARY KEY AUTOINCREMENT, acheteur_id INTEGER, producteur_id INTEGER, produit TEXT,
      quantite INTEGER, unite TEXT, prix_unitaire INTEGER, total INTEGER, taux REAL, commission INTEGER, net INTEGER, delai TEXT,
      statut TEXT DEFAULT 'a_payer', operateur TEXT, reference TEXT, created_at TEXT DEFAULT (datetime('now')))`);
    db.run(`CREATE TABLE IF NOT EXISTS magasins(id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT, ville TEXT, adresse TEXT, telephone TEXT, lat REAL, lon REAL, jeton TEXT)`);
    db.run(`CREATE TABLE IF NOT EXISTS articles(id INTEGER PRIMARY KEY AUTOINCREMENT, magasin_id INTEGER, nom TEXT, prix INTEGER, unite TEXT)`);
    db.run(`CREATE TABLE IF NOT EXISTS cmd_super(id INTEGER PRIMARY KEY AUTOINCREMENT, magasin_id INTEGER, jeton TEXT, client TEXT, telephone TEXT, email TEXT,
      adresse TEXT, lat REAL, lon REAL, lignes TEXT, total INTEGER, commission INTEGER DEFAULT 0, statut TEXT DEFAULT 'en_attente', created_at TEXT DEFAULT (datetime('now')))`);
    [['cmd_super', 'frais INTEGER DEFAULT 0'], ['cmd_super', 'tva INTEGER DEFAULT 0'], ['commandes', 'tva INTEGER DEFAULT 0'], ['commandes', 'tva_taux REAL DEFAULT 0'],
      ['magasins', "statut TEXT DEFAULT 'valide'"], ['magasins', 'responsable TEXT'], ['magasins', 'rccm TEXT'], ['magasins', 'ifu TEXT'], ['magasins', 'email TEXT']]
      .forEach(([t, c]) => { try { db.run('ALTER TABLE ' + t + ' ADD COLUMN ' + c); } catch (err) {} });
    if (!amorce) {
      amorce = true;
      if (process.env.SEED_TEST !== '0' && !db.get("SELECT id FROM magasins WHERE nom LIKE '%(TEST)%'")) {
        const base = [['Riz 25 kg', 18000, 'sac'], ['Huile végétale 5 L', 6500, 'bidon'], ['Sucre 1 kg', 900, 'kg'], ['Lait en poudre 400 g', 2800, 'boîte'], ['Pâtes alimentaires 500 g', 600, 'paquet'], ['Tomate concentrée 400 g', 700, 'boîte'], ['Eau minérale 1,5 L', 400, 'bouteille'], ['Savon de ménage', 350, 'pièce'], ['Œufs (plateau de 30)', 2500, 'plateau'], ['Poulet congelé 1 kg', 3200, 'kg']];
        [['Erevan Haie Vive (TEST)', 'Cotonou', 'Haie Vive', 6.3565, 2.3990], ['Super U Akpakpa PK3 (TEST)', 'Cotonou', 'Carrefour PK3, Akpakpa', 6.3560, 2.4560], ['Bonne Chose Cadjehoun (TEST)', 'Cotonou', 'Cadjehoun', 6.3600, 2.3900]].forEach(m => {
          const id = db.run("INSERT INTO magasins(nom,ville,adresse,telephone,lat,lon,jeton,statut,responsable,rccm,ifu,email) VALUES(?,?,?,?,?,?,?,'valide','Test','TEST','TEST','test@example.com')", [m[0], m[1], m[2], '0100000000', m[3], m[4], jeton()]);
          base.forEach(a => db.run('INSERT INTO articles(magasin_id,nom,prix,unite) VALUES(?,?,?,?)', [id, a[0], a[1], a[2]]));
        });
      }
    }
  };
  const km = (a, b, c, d) => { const r = x => x * Math.PI / 180, h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const TRANCHE_KM = Number(process.env.FRAIS_LIVRAISON_KM) || 4, FRAIS_TRANCHE = Number(process.env.FRAIS_LIVRAISON_TRANCHE) || 1000;
  const frais = (a, b, c, d) => Math.max(1, Math.ceil(km(a, b, c, d) / TRANCHE_KM)) * FRAIS_TRANCHE;
  const carte = (lat, lon) => (lat && lon) ? `<a href="https://www.google.com/maps?q=${lat},${lon}" target="_blank" rel="noopener">📍 Voir sur la carte</a>` : '';
  const moi = req => req.session.user || {};
  const prod = req => db.get('SELECT * FROM producteurs WHERE user_id=?', [moi(req).id]);
  const ach = req => db.get('SELECT * FROM acheteurs WHERE user_id=?', [moi(req).id]);
  const bouton = (url, champ, val, label, cls = '') => `<form method="post" action="${url}" style="display:inline"><button class="${cls}" name="${champ}" value="${val}">${label}</button></form>`;

  // ---------- Création de la commande quand le vendeur accepte l'offre ----------
  app.post('/producteur/offres/:id/:action', need('producteur'), (req, res, next) => {
    if (req.params.action === 'accepter') {
      tables();
      const o = db.get(`SELECT o.*, p.nom, p.unite, p.delai_livraison, p.categorie, pr.id pid FROM offres o JOIN produits p ON p.id=o.produit_id
        JOIN producteurs pr ON pr.id=p.producteur_id WHERE o.id=? AND pr.user_id=? AND o.statut='en_attente'`, [req.params.id, moi(req).id]);
      if (o) {
        const total = o.quantite * o.prix_propose, commission = Math.round(total * TAUX_B2B), tt = EXO.includes(o.categorie) ? 0 : TVA;
        db.run('INSERT INTO commandes(acheteur_id,producteur_id,produit,quantite,unite,prix_unitaire,total,taux,commission,net,delai,tva,tva_taux) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
          [o.acheteur_id, o.pid, o.nom, o.quantite, o.unite, o.prix_propose, total, TAUX_B2B, commission, total - commission, o.delai_livraison || 'À convenir', Math.round(total * tt), tt]);
        const u = db.get('SELECT u.email FROM acheteurs a JOIN users u ON u.id=a.user_id WHERE a.id=?', [o.acheteur_id]);
        if (u) sendMail({ to: u.email, subject: `${cfg.APP_NAME} : offre acceptée`, text: `Votre offre pour « ${o.nom} » est acceptée. Connectez-vous, validez le délai de livraison et payez depuis « Commandes ».` });
      }
    }
    next();
  });

  // ---------- Panel acheteur ----------
  app.get('/acheteur/commandes', need('acheteur'), (req, res) => {
    tables();
    const l = db.all(`SELECT c.*, pr.entreprise FROM commandes c JOIN producteurs pr ON pr.id=c.producteur_id WHERE c.acheteur_id=? ORDER BY c.id DESC`, [ach(req).id]);
    page(req, res, 'Commandes', `<h1>Mes commandes</h1>${l.map(c => `<div class="card"><b>${e(c.produit)}</b> · ${c.quantite} ${e(c.unite)} · ${e(c.entreprise)}<br>
Délai de livraison : <b>${e(c.delai)}</b><br>${c.statut === 'a_payer' ? `À payer : <b>${fc(c.total + c.tva)}</b> <small>(dont TVA ${fc(c.tva)})</small>
<form method="post" action="/acheteur/commandes/${c.id}/payer"><p>Envoyez ${fc(c.total + c.tva)} à :</p>${cfg.PAIEMENTS.map(p => `<p><b>${e(p.operateur)}</b> ${e(p.numero)} (${e(p.titulaire)})</p>`).join('')}
<label>Opérateur<select name="operateur">${cfg.PAIEMENTS.map(p => `<option>${e(p.operateur)}</option>`).join('')}</select></label>
<label>Référence de la transaction<input name="reference" required maxlength="60"></label>
<label><input type="checkbox" name="delai" required> J’ai pris connaissance du délai de livraison et je l’accepte</label><button>Valider et payer</button></form>`
  : `Montant payé : <b>${fc(c.total + c.tva)}</b> · <span class="badge">${ST[c.statut]}</span> · <a href="/recu/${c.id}">Reçu</a>`}</div>`).join('') || '<p>Aucune commande.</p>'}`);
  });
  app.post('/acheteur/commandes/:id/payer', need('acheteur'), (req, res) => {
    tables();
    const c = db.get("SELECT id FROM commandes WHERE id=? AND acheteur_id=? AND statut='a_payer'", [req.params.id, ach(req).id]);
    if (c && req.body.delai && req.body.reference) {
      db.run("UPDATE commandes SET statut='paiement_declare', operateur=?, reference=? WHERE id=?", [String(req.body.operateur).slice(0, 40), String(req.body.reference).slice(0, 60), c.id]);
      sendMail({ to: cfg.ORG_EMAIL, subject: 'Paiement à vérifier', text: `Commande CMD-${c.id} : paiement déclaré.` });
      flash(req, 'ok', 'Paiement déclaré. Il sera confirmé après vérification.');
    }
    res.redirect('/acheteur/commandes');
  });

  // ---------- Panel vendeur ----------
  app.get('/producteur/commandes', need('producteur'), (req, res) => {
    tables();
    const l = db.all(`SELECT c.*, a.entreprise acheteur FROM commandes c JOIN acheteurs a ON a.id=c.acheteur_id WHERE c.producteur_id=? ORDER BY c.id DESC`, [prod(req).id]);
    page(req, res, 'Commandes', `<h1>Mes commandes</h1>${l.map(c => `<div class="card"><b>${e(c.produit)}</b> · ${c.quantite} ${e(c.unite)} · ${e(c.acheteur)} · <span class="badge">${ST[c.statut]}</span><br>
Total vendu HT : ${fc(c.total)}<br>TVA collectée (à reverser à l’État) : ${fc(c.tva)}<br>Commission de l’application (${(c.taux * 100).toFixed(2).replace(/\.?0+$/, '')} %) : −${fc(c.commission)}<br>
<b>Votre revenu net : ${fc(c.net)}</b><br><small>🚚 Livraison prise en charge par le fournisseur (vous). Délai : ${e(c.delai)}</small><br>
<a href="/recu/${c.id}">Reçu</a> ${c.statut === 'payee' ? bouton(`/producteur/commandes/${c.id}/livree`, 'x', '1', 'Marquer livrée') : ''}</div>`).join('') || '<p>Aucune commande.</p>'}`);
  });
  app.post('/producteur/commandes/:id/livree', need('producteur'), (req, res) => {
    tables();
    db.run("UPDATE commandes SET statut='livree' WHERE id=? AND producteur_id=? AND statut='payee'", [req.params.id, prod(req).id]);
    res.redirect('/producteur/commandes');
  });

  // ---------- Reçu ----------
  app.get('/recu/:id', need(null), (req, res) => {
    tables();
    const c = db.get(`SELECT c.*, a.entreprise acheteur, a.user_id au, pr.entreprise vendeur, pr.user_id pu FROM commandes c JOIN acheteurs a ON a.id=c.acheteur_id JOIN producteurs pr ON pr.id=c.producteur_id WHERE c.id=?`, [req.params.id]);
    const u = moi(req);
    if (!c || !(u.role === 'admin' || u.id === c.au || u.id === c.pu)) return res.redirect('/');
    const complet = u.role === 'admin' || u.id === c.pu;
    page(req, res, 'Reçu', `<div class="card"><h1>Reçu CMD-${c.id}</h1><p>${e(c.produit)} · ${c.quantite} ${e(c.unite)} × ${fc(c.prix_unitaire)}</p>
<p>Acheteur : ${e(c.acheteur)}<br>Vendeur : ${e(c.vendeur)}</p><p>Total HT : ${fc(c.total)}<br>TVA (${Math.round(c.tva_taux * 100)} %) : ${fc(c.tva)}<br><b>Total payé TTC : ${fc(c.total + c.tva)}</b></p>
${complet ? `<p>Commission de l’application : ${fc(c.commission)}<br><b>Net vendeur : ${fc(c.net)}</b></p><p>Livraison prise en charge par le fournisseur.</p>` : ''}
<p>Statut : ${ST[c.statut]}</p><button onclick="print()">Imprimer</button></div>`);
  });

  // ---------- Panel agence ----------
  app.get('/admin/commandes', need('admin'), (req, res) => {
    tables();
    const b = db.all(`SELECT c.*, a.entreprise acheteur, a.telephone at, pr.entreprise vendeur, pr.telephone pt FROM commandes c JOIN acheteurs a ON a.id=c.acheteur_id JOIN producteurs pr ON pr.id=c.producteur_id ORDER BY c.id DESC`);
    const s = db.all('SELECT c.*, m.nom magasin FROM cmd_super c JOIN magasins m ON m.id=c.magasin_id ORDER BY c.id DESC');
    const gain = b.filter(c => ['payee', 'livree'].includes(c.statut)).reduce((t, c) => t + c.commission, 0) + s.filter(c => ['confirmee', 'livree'].includes(c.statut)).reduce((t, c) => t + c.commission, 0);
    page(req, res, 'Commandes', `<h1>Transactions</h1><div class="card"><b>Commissions encaissées : ${fc(gain)}</b></div><p><a class="btn2" href="/admin/magasins">Gérer les supermarchés</a></p>
<h2>Ventes entre professionnels</h2>${b.map(c => `<div class="card"><b>CMD-${c.id} · ${e(c.produit)}</b> · ${c.quantite} ${e(c.unite)} × ${fc(c.prix_unitaire)} · <span class="badge">${ST[c.statut]}</span><br>
Acheteur : ${e(c.acheteur)} (${e(c.at)}) · Vendeur : ${e(c.vendeur)} (${e(c.pt)})<br>Total HT ${fc(c.total)} · TVA ${fc(c.tva)} · TTC ${fc(c.total + c.tva)} · Commission ${fc(c.commission)} · Net vendeur ${fc(c.net)}<br>
Délai : ${e(c.delai)} · Paiement : ${e(c.operateur) || '—'} ${e(c.reference)}<br>
${c.statut === 'paiement_declare' ? bouton(`/admin/commandes/${c.id}`, 'statut', 'payee', 'Confirmer le paiement') : ''}${c.statut === 'payee' ? bouton(`/admin/commandes/${c.id}`, 'statut', 'livree', 'Marquer livrée') : ''}<a href="/recu/${c.id}"> Reçu</a></div>`).join('') || '<p>Aucune.</p>'}
<h2>Commandes supermarchés</h2>${s.map(c => `<div class="card"><b>CS-${c.id} · ${e(c.magasin)}</b> · <span class="badge">${ST[c.statut]}</span><br>Client : ${e(c.client)} · ${e(c.telephone)} · ${e(c.adresse)} ${carte(c.lat, c.lon)}<br>
Articles HT ${fc(c.total)} · TVA ${fc(c.tva)} · Livraison (client) ${fc(c.frais)} · Commission 0,75 % : ${fc(c.commission)}</div>`).join('') || '<p>Aucune.</p>'}`);
  });
  app.post('/admin/commandes/:id', need('admin'), (req, res) => {
    tables();
    const ok = { paiement_declare: ['payee'], payee: ['livree'] };
    const c = db.get('SELECT statut FROM commandes WHERE id=?', [req.params.id]);
    if (c && (ok[c.statut] || []).includes(req.body.statut)) db.run('UPDATE commandes SET statut=? WHERE id=?', [req.body.statut, req.params.id]);
    res.redirect('/admin/commandes');
  });

  // ---------- Supermarchés : administration ----------
  app.get('/admin/magasins', need('admin'), (req, res) => {
    tables();
    const base = req.protocol + '://' + req.get('host');
    page(req, res, 'Supermarchés', `<h1>Supermarchés</h1>${db.all('SELECT * FROM magasins ORDER BY id DESC').map(m => `<div class="card"><b>${e(m.nom)}</b> · ${e(m.ville)} ${carte(m.lat, m.lon)} · <span class="badge">${m.statut}</span><br><small>${e(m.responsable)} · RCCM ${e(m.rccm)} · IFU ${e(m.ifu)} · ${e(m.telephone)}</small><br>${m.statut === 'en_attente' ? bouton('/admin/magasins/' + m.id, 'statut', 'valide', 'Valider') + bouton('/admin/magasins/' + m.id, 'statut', 'rejete', 'Rejeter', 'danger') + '<br>' : ''}Lien privé du supermarché :<br><small style="word-break:break-all">${e(base)}/magasin/${m.jeton}</small></div>`).join('')}
<form method="post" class="card"><h2>Ajouter un supermarché</h2>
<label>Nom<input name="nom" required></label><label>Ville<input name="ville" required></label><label>Adresse<input name="adresse"></label><label>Téléphone<input name="telephone" type="tel" required></label>
<input type="hidden" name="lat" id="lat"><input type="hidden" name="lon" id="lon"><button type="button" id="gps">📍 Utiliser ma position actuelle</button> <small id="gpsok"></small>
<label>Produits, un par ligne : nom;prix;unité<textarea name="articles" rows="6" placeholder="Riz 25kg;18000;sac&#10;Huile 5L;6500;bidon" required></textarea></label><button>Enregistrer</button></form>
<script>document.getElementById('gps').onclick=function(){navigator.geolocation.getCurrentPosition(function(p){document.getElementById('lat').value=p.coords.latitude;document.getElementById('lon').value=p.coords.longitude;document.getElementById('gpsok').textContent='Position enregistrée ✅'},function(){alert('Localisation refusée')})}</script>`);
  });
  app.post('/admin/magasins', need('admin'), (req, res) => {
    tables();
    const b = req.body, lat = parseFloat(b.lat), lon = parseFloat(b.lon);
    if (!b.nom || !Number.isFinite(lat) || !Number.isFinite(lon)) { flash(req, 'err', 'Nom et position obligatoires.'); return res.redirect('/admin/magasins'); }
    const id = db.run('INSERT INTO magasins(nom,ville,adresse,telephone,lat,lon,jeton) VALUES(?,?,?,?,?,?,?)', [b.nom, b.ville, b.adresse || '', b.telephone, lat, lon, jeton()]);
    String(b.articles).split('\n').forEach(l => {
      const [nom, prix, unite] = l.split(';').map(x => x.trim());
      if (nom && parseInt(prix, 10) > 0) db.run('INSERT INTO articles(magasin_id,nom,prix,unite) VALUES(?,?,?,?)', [id, nom.slice(0, 80), parseInt(prix, 10), (unite || 'unité').slice(0, 20)]);
    });
    res.redirect('/admin/magasins');
  });

  // ---------- Client simple : supermarchés, panier, commande ----------
  app.get('/supermarches', (req, res) => {
    tables();
    const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon), geo = Number.isFinite(lat) && Number.isFinite(lon);
    const l = db.all("SELECT * FROM magasins WHERE statut='valide'").map(m => ({ ...m, d: geo ? km(lat, lon, m.lat, m.lon) : null })).sort((a, b) => geo ? a.d - b.d : a.nom.localeCompare(b.nom));
    page(req, res, 'Supermarchés', `<h1>🛒 Supermarchés</h1><button type="button" id="loc">📍 Supermarchés près de moi</button>
${l.map(m => `<div class="card"><b>${e(m.nom)}</b> · ${e(m.ville)}${m.d !== null ? ` · <b>${m.d.toFixed(1)} km</b>` : ''}<br><small>${e(m.adresse)}${m.ifu ? ' · IFU ' + e(m.ifu) : ''}${m.rccm ? ' · RCCM ' + e(m.rccm) : ''}</small><br><a class="btn" href="/supermarche/${m.id}">Choisir ce supermarché</a></div>`).join('') || '<p>Aucun supermarché pour le moment.</p>'}
<script>document.getElementById('loc').onclick=function(){navigator.geolocation.getCurrentPosition(function(p){location.href='/supermarches?lat='+p.coords.latitude+'&lon='+p.coords.longitude},function(){alert('Localisation refusée')})}</script>`);
  });
  app.get('/supermarche/:id', (req, res) => {
    tables();
    const m = db.get("SELECT * FROM magasins WHERE id=? AND statut='valide'", [req.params.id]);
    if (!m) return res.redirect('/supermarches');
    const art = db.all('SELECT * FROM articles WHERE magasin_id=? ORDER BY nom', [m.id]);
    page(req, res, m.nom, `<h1>${e(m.nom)}</h1><p>${e(m.ville)} · ${e(m.adresse)}</p>
<form method="post" class="card"><h2>Mon panier</h2>
${art.map(a => `<label>${e(a.nom)} — ${fc(a.prix)} HT / ${e(a.unite)}<input type="number" min="0" max="999" value="0" name="q${a.id}" data-p="${a.prix}"></label>`).join('')}
<p style="font-size:1.2rem"><b>Articles HT : <span id="tot">0 FCFA</span></b></p><p>TVA (${Math.round(TVA * 100)} %) : <b id="tv">0 FCFA</b></p><p>🚚 Livraison à votre charge : <b id="liv">calcul…</b><br><b>Total à payer : <span id="pay">—</span></b></p>
<h2>Livraison</h2><label>Nom<input name="client" required></label><label>Téléphone<input name="telephone" type="tel" required></label>
<label>E-mail (facultatif, pour être prévenu)<input name="email" type="email"></label><label>Adresse de livraison<input name="adresse" required></label>
<input type="hidden" name="lat" id="lat"><input type="hidden" name="lon" id="lon"><p id="gpsok">📍 Localisation en cours…</p><button>Valider ma commande</button></form>
<script>var S=0,F=null,SL=${m.lat},SO=${m.lon};function fr(a,b){var r=Math.PI/180,h=Math.sin((SL-a)*r/2)**2+Math.cos(a*r)*Math.cos(SL*r)*Math.sin((SO-b)*r/2)**2;return Math.max(1,Math.ceil(12742*Math.asin(Math.sqrt(h))/${TRANCHE_KM}))*${FRAIS_TRANCHE}}function aff(){var l=document.getElementById('liv'),p=document.getElementById('pay');if(F===null){l.textContent='calcul avec votre position…';p.textContent='—'}else{l.textContent=F.toLocaleString('fr-FR')+' FCFA';p.textContent=(S+Math.round(S*${TVA})+F).toLocaleString('fr-FR')+' FCFA'}}var q=document.querySelectorAll('input[data-p]');function m(){var s=0;q.forEach(function(i){s+=(+i.value||0)*(+i.dataset.p)});document.getElementById('tot').textContent=s.toLocaleString('fr-FR')+' FCFA';S=s;document.getElementById('tv').textContent=Math.round(s*${TVA}).toLocaleString('fr-FR')+' FCFA';aff()}q.forEach(function(i){i.oninput=m});aff();
navigator.geolocation.getCurrentPosition(function(p){document.getElementById('lat').value=p.coords.latitude;document.getElementById('lon').value=p.coords.longitude;document.getElementById('gpsok').textContent='📍 Position enregistrée ✅';F=fr(p.coords.latitude,p.coords.longitude);aff()},function(){document.getElementById('gpsok').textContent='⚠️ Activez la localisation du téléphone, puis rechargez la page.'});</script>`);
  });
  app.post('/supermarche/:id', (req, res) => {
    tables();
    const m = db.get("SELECT * FROM magasins WHERE id=? AND statut='valide'", [req.params.id]), b = req.body, lat = parseFloat(b.lat), lon = parseFloat(b.lon);
    if (!m) return res.redirect('/supermarches');
    const lignes = db.all('SELECT * FROM articles WHERE magasin_id=?', [m.id]).map(a => ({ nom: a.nom, unite: a.unite, prix: a.prix, q: Math.min(parseInt(b['q' + a.id], 10) || 0, 999) })).filter(l => l.q > 0);
    if (!lignes.length || !b.client || !b.telephone || !b.adresse || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      flash(req, 'err', 'Panier vide, champs manquants ou localisation non activée.'); return res.redirect('/supermarche/' + m.id);
    }
    const total = lignes.reduce((t, l) => t + l.q * l.prix, 0), j = jeton();
    db.run('INSERT INTO cmd_super(magasin_id,jeton,client,telephone,email,adresse,lat,lon,lignes,total,frais,tva) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      [m.id, j, String(b.client).slice(0, 80), String(b.telephone).slice(0, 30), String(b.email || '').slice(0, 100), String(b.adresse).slice(0, 200), lat, lon, JSON.stringify(lignes), total, frais(m.lat, m.lon, lat, lon), tvaDe(total)]);
    sendMail({ to: cfg.ORG_EMAIL, subject: 'Nouvelle commande supermarché', text: `${m.nom} : ${fc(total)}` });
    res.redirect('/suivi-commande/' + j);
  });
  app.get('/suivi-commande/:jeton', (req, res) => {
    tables();
    const c = db.get('SELECT c.*, m.nom magasin FROM cmd_super c JOIN magasins m ON m.id=c.magasin_id WHERE c.jeton=?', [req.params.jeton]);
    if (!c) return res.redirect('/supermarches');
    const msg = { en_attente: '⏳ Votre commande attend la confirmation du supermarché.', confirmee: '✅ Commande confirmée : vous serez livré.', livree: '📦 Commande livrée.' };
    page(req, res, 'Ma commande', `<h1>Ma commande CS-${c.id}</h1><div class="card"><div class="flash ok">${msg[c.statut] || ST[c.statut]}</div><p><b>${e(c.magasin)}</b></p>
<table>${JSON.parse(c.lignes).map(l => `<tr><td>${e(l.nom)}</td><td>${l.q} × ${fc(l.prix)}</td><td>${fc(l.q * l.prix)}</td></tr>`).join('')}</table>
<p>Articles HT : ${fc(c.total)}<br>TVA : ${fc(c.tva)}<br>Livraison (à votre charge) : ${fc(c.frais)}<br><b>Total à payer : ${fc(c.total + c.tva + c.frais)}</b></p><p>${e(c.adresse)}<br>${e(c.telephone)}</p><small>Gardez cette page ouverte pour suivre votre commande.</small></div>`);
  });

  // ---------- Espace du supermarché (lien privé) ----------
  app.get('/magasin/:jeton', (req, res) => {
    tables();
    const m = db.get('SELECT * FROM magasins WHERE jeton=?', [req.params.jeton]);
    if (!m) return res.redirect('/');
    const l = db.all('SELECT * FROM cmd_super WHERE magasin_id=? ORDER BY id DESC', [m.id]);
    page(req, res, m.nom, `<h1>${e(m.nom)} · Commandes</h1>${csvx.bloc(m)}${l.map(c => `<div class="card"><b>CS-${c.id}</b> · <span class="badge">${ST[c.statut]}</span><br>Client : ${e(c.client)} · <a href="tel:${e(c.telephone)}">${e(c.telephone)}</a><br>${e(c.adresse)} ${carte(c.lat, c.lon)}
<table>${JSON.parse(c.lignes).map(x => `<tr><td>${e(x.nom)}</td><td>${x.q} × ${fc(x.prix)}</td></tr>`).join('')}</table>
<b>Articles HT ${fc(c.total)}</b> · TVA ${fc(c.tva)} · Livraison payée par le client : ${fc(c.frais)}<br>Commission de l’application (0,75 % sur le HT) : −${fc(Math.round(c.total * TAUX_SUPER))}<br><b>Net pour le supermarché : ${fc(c.total - Math.round(c.total * TAUX_SUPER))}</b><br><small>🚚 Livraison facturée au client, à régler au livreur.</small><br>
${c.statut === 'en_attente' ? bouton(`/magasin/${m.jeton}/${c.id}`, 'statut', 'confirmee', 'Confirmer la commande') + bouton(`/magasin/${m.jeton}/${c.id}`, 'statut', 'annulee', 'Refuser', 'danger') : ''}${c.statut === 'confirmee' ? bouton(`/magasin/${m.jeton}/${c.id}`, 'statut', 'livree', 'Marquer livrée') : ''}</div>`).join('') || '<p>Aucune commande.</p>'}`);
  });
  app.post('/magasin/:jeton/:id', (req, res) => {
    tables();
    const m = db.get('SELECT id FROM magasins WHERE jeton=?', [req.params.jeton]);
    const c = m && db.get('SELECT * FROM cmd_super WHERE id=? AND magasin_id=?', [req.params.id, m.id]);
    const ok = { en_attente: ['confirmee', 'annulee'], confirmee: ['livree'] };
    if (c && (ok[c.statut] || []).includes(req.body.statut)) {
      const commission = req.body.statut === 'confirmee' ? Math.round(c.total * TAUX_SUPER) : c.commission;
      db.run('UPDATE cmd_super SET statut=?, commission=? WHERE id=?', [req.body.statut, commission, c.id]);
      if (req.body.statut === 'confirmee' && c.email) sendMail({ to: c.email, subject: `${cfg.APP_NAME} : commande confirmée`, text: `Votre commande CS-${c.id} est confirmée : vous serez livré.` });
    }
    res.redirect('/magasin/' + req.params.jeton);
  });
  const ajouterArticles = (id, texte) => String(texte).split('\n').forEach(l => {
    const [nom, prix, unite] = l.split(';').map(x => x.trim());
    if (nom && parseInt(prix, 10) > 0) db.run('INSERT INTO articles(magasin_id,nom,prix,unite) VALUES(?,?,?,?)', [id, nom.slice(0, 80), parseInt(prix, 10), (unite || 'unité').slice(0, 20)]);
  });
  app.get('/inscription/supermarche', (req, res) => page(req, res, 'Inscrire mon supermarché', `<h1>Inscrire mon supermarché</h1><p>Votre supermarché apparaîtra dans la liste après validation de votre dossier.</p>
<form method="post" enctype="multipart/form-data" class="card"><label>Nom du supermarché *<input name="nom" required maxlength="100"></label><label>Nom du responsable *<input name="responsable" required></label>
<label>Numéro RCCM *<input name="rccm" required></label><label>Numéro IFU *<input name="ifu" required></label><label>Ville *<input name="ville" required></label><label>Adresse *<input name="adresse" required></label>
<label>Téléphone / WhatsApp *<input name="telephone" type="tel" required></label><label>E-mail *<input name="email" type="email" required></label>
<input type="hidden" name="lat" id="lat"><input type="hidden" name="lon" id="lon"><button type="button" id="gps">📍 Enregistrer la position du supermarché</button> <small id="gpsok">Faites-le depuis le supermarché.</small>
<h3>Vos produits (prix hors taxe)</h3><label>Importer un fichier CSV (nom ; prix ; unité)<input type="file" name="csv" accept=".csv,text/csv"></label><p><a href="/modele-produits.csv">Télécharger le modèle CSV</a></p><label>Ou saisir à la main, un par ligne : nom;prix;unité<textarea name="articles" rows="5" placeholder="Riz 25kg;18000;sac"></textarea></label>
<label><input type="checkbox" name="accepte" required> Les informations fournies sont exactes et j’accepte les conditions de la plateforme *</label><button>Envoyer mon inscription</button></form>
<script>document.getElementById('gps').onclick=function(){navigator.geolocation.getCurrentPosition(function(p){document.getElementById('lat').value=p.coords.latitude;document.getElementById('lon').value=p.coords.longitude;document.getElementById('gpsok').textContent='Position enregistrée ✅'},function(){alert('Localisation refusée')})}</script>`));
  app.post('/inscription/supermarche', csvx.mw, (req, res) => {
    tables();
    const b = req.body, lat = parseFloat(b.lat), lon = parseFloat(b.lon), lu = csvx.catalogue(b.articles, req.file);
    if (!['nom', 'responsable', 'rccm', 'ifu', 'ville', 'adresse', 'telephone', 'email'].every(k => String(b[k] || '').trim()) || !b.accepte || !lu.articles.length || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      flash(req, 'err', 'Remplissez tous les champs, ajoutez au moins un produit valide et enregistrez la position du supermarché.'); return res.redirect('/inscription/supermarche');
    }
    const j = jeton(), cut = (k, n) => String(b[k]).trim().slice(0, n);
    const id = db.run("INSERT INTO magasins(nom,ville,adresse,telephone,lat,lon,jeton,statut,responsable,rccm,ifu,email) VALUES(?,?,?,?,?,?,?,'en_attente',?,?,?,?)",
      [cut('nom', 100), cut('ville', 60), cut('adresse', 150), cut('telephone', 30), lat, lon, j, cut('responsable', 80), cut('rccm', 40), cut('ifu', 40), cut('email', 100)]);
    csvx.importer(id, lu.articles, false);
    sendMail({ to: cfg.ORG_EMAIL, subject: 'Nouveau supermarché à valider', text: cut('nom', 100) + ' (' + cut('ville', 60) + ')' });
    page(req, res, 'Inscription envoyée', `<div class="card"><h1>Inscription envoyée ✅</h1><p>Votre dossier sera étudié. Votre supermarché apparaîtra ensuite dans la liste.</p><p>Gardez ce lien privé pour suivre vos commandes :<br><b style="word-break:break-all">${e(req.protocol + '://' + req.get('host'))}/magasin/${j}</b></p></div>`);
  });
  app.post('/admin/magasins/:id', need('admin'), (req, res) => {
    tables();
    if (['valide', 'rejete'].includes(req.body.statut)) db.run('UPDATE magasins SET statut=? WHERE id=?', [req.body.statut, req.params.id]);
    res.redirect('/admin/magasins');
  });

};
