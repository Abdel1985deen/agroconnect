const path = require('path'), crypto = require('crypto'), multer = require('multer'), fs = require('fs');

module.exports = (app, { db, v, cfg, page, need, flash, sendMail }) => {
  const e = v.esc, DIR = path.join(__dirname, 'private', 'docs');
  fs.mkdirSync(DIR, { recursive: true });
  const PIECES = { rccm: 'Copie du RCCM', ifu: 'Copie de l’IFU', cip: 'Carte CIP du gérant', photo: 'Photo du produit', licence: 'Déclaration du produit / licence de vente' };
  const upload = multer({
    storage: multer.diskStorage({
      destination: (r, f, cb) => cb(null, DIR),
      filename: (r, f, cb) => cb(null, 'fin-' + crypto.randomBytes(10).toString('hex') + path.extname(f.originalname).toLowerCase())
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (r, f, cb) => cb(null, (f.fieldname === 'photo' ? /\.(jpe?g|png|webp)$/i : /\.(pdf|jpe?g|png|webp)$/i).test(f.originalname))
  }).fields(Object.keys(PIECES).map(name => ({ name, maxCount: 1 })));
  const table = () => db.run(`CREATE TABLE IF NOT EXISTS financements(id INTEGER PRIMARY KEY AUTOINCREMENT,
    entreprise TEXT, email TEXT, telephone TEXT, donnees TEXT, fichiers TEXT, statut TEXT DEFAULT 'en_attente', created_at TEXT DEFAULT (datetime('now')))`);

  // [nom, libellé, type ou liste, obligatoire]
  const SECTIONS = [
    ['Votre entreprise', [
      ['entreprise', 'Raison sociale', 'text', 1],
      ['forme', 'Forme juridique', ['Entreprise individuelle', 'SARL', 'SAS', 'SA', 'Coopérative', 'Autre'], 1],
      ['creation', 'Date de création', 'date', 1],
      ['num_rccm', 'Numéro RCCM', 'text', 1],
      ['num_ifu', 'Numéro IFU', 'text', 1],
      ['capital', 'Capital social actuel (FCFA)', 'number', 1],
      ['effectif', 'Nombre d’employés', 'number'],
      ['ca', 'Chiffre d’affaires de l’année passée (FCFA)', 'number']]],
    ['Gérant et contacts', [
      ['gerant', 'Nom et prénoms du gérant', 'text', 1],
      ['email', 'E-mail', 'email', 1],
      ['telephone', 'Téléphone principal', 'tel', 1],
      ['telephone2', 'Téléphone secondaire / WhatsApp', 'tel'],
      ['ville', 'Ville', 'text', 1],
      ['adresse', 'Adresse de l’entreprise (facultative)', 'text']]],
    ['Produit et besoin', [
      ['produit', 'Produit principal', 'text', 1],
      ['montant', 'Montant recherché (FCFA)', 'number', 1],
      ['type', 'Type de financement', ['Crédit', 'Entrée au capital', 'Subvention', 'Garantie', 'Partenariat commercial', 'Autre'], 1],
      ['duree', 'Durée souhaitée (mois)', 'number'],
      ['objet', 'À quoi servira le financement ?', 'area', 1]]]
  ];
  const CHAMPS = SECTIONS.flatMap(s => s[1]);

  const champ = (b, [n, label, type, req]) => {
    const a = `name="${n}" ${req ? 'required' : ''}`;
    const input = Array.isArray(type)
      ? `<select ${a}><option value="">Choisir…</option>${type.map(o => `<option ${b[n] === o ? 'selected' : ''}>${e(o)}</option>`).join('')}</select>`
      : type === 'area' ? `<textarea ${a} rows="4" maxlength="2000">${e(b[n])}</textarea>`
      : `<input ${a} type="${type}" value="${e(b[n])}" ${type === 'number' ? 'min="0"' : 'maxlength="200"'}>`;
    return `<label>${label}${req ? ' *' : ''}${input}</label>`;
  };

  const CONDITIONS = [
    `L’ouverture du compte et l’étude du dossier ne garantissent ni un financement ni un partenariat. La décision appartient au financeur ou au partenaire.`,
    `L’entreprise certifie que les informations et les pièces fournies sont exactes, à jour et authentiques. Toute fausse déclaration entraîne le rejet du dossier ou la fermeture du compte.`,
    `L’entreprise autorise ${cfg.ORG_NAME} à vérifier le dossier et à le transmettre aux seuls financeurs ou partenaires concernés par sa demande.`,
    `Les données personnelles sont utilisées uniquement pour traiter la demande. Leur accès, leur correction ou leur suppression peut être demandé à ${cfg.ORG_EMAIL}.`,
    `Aucuns frais ni commission ne sont dus sans avoir été communiqués à l’avance et acceptés par écrit.`,
    `L’entreprise signale tout changement important (gérant, capital, activité, contacts).`
  ];

  const form = (b = {}, err) => `<h1>Demande de financement et de partenariat</h1>
${err ? `<div class="flash err">${e(err)}</div>` : ''}
<div class="card"><p><b>Préparez ces pièces</b> (PDF ou image, 5 Mo maximum chacune) :</p><ul>${Object.values(PIECES).map(p => `<li>${p}</li>`).join('')}</ul></div>
<form method="post" action="/financement" enctype="multipart/form-data" class="card">
${SECTIONS.map(([titre, champs], i) => `<h2>${i + 1}. ${titre}</h2>${champs.map(c => champ(b, c)).join('')}`).join('')}
<h2>4. Pièces à joindre</h2>
${Object.entries(PIECES).map(([n, l]) => `<label>${l} *<input type="file" name="${n}" required accept="${n === 'photo' ? 'image/*' : '.pdf,.jpg,.jpeg,.png,.webp'}"></label>`).join('')}
<h2>5. Conditions d’ouverture de compte</h2><ol>${CONDITIONS.map(c => `<li>${e(c)}</li>`).join('')}</ol>
<label><input type="checkbox" name="accepte" value="1" required> J’ai lu et j’accepte les conditions *</label>
<label><input type="checkbox" name="habilite" value="1" required> Je suis habilité(e) à engager cette entreprise *</label>
<button>Envoyer ma demande</button></form>`;

  app.get('/financement', (req, res) => page(req, res, 'Financement', form()));
  app.post('/financement', upload, (req, res) => {
    const b = req.body, f = req.files || {};
    const fail = m => { Object.values(f).flat().forEach(x => fs.unlink(x.path, () => {})); page(req, res, 'Financement', form(b, m), 400); };
    if (CHAMPS.some(([n, , , r]) => r && !String(b[n] || '').trim())) return fail('Remplissez tous les champs obligatoires (*).');
    if (Object.keys(PIECES).some(n => !f[n])) return fail('Joignez les 5 pièces au bon format.');
    if (!b.accepte || !b.habilite) return fail('Vous devez accepter les conditions.');
    table();
    const donnees = Object.fromEntries(CHAMPS.map(([n]) => [n, String(b[n] || '').trim().slice(0, 2000)]));
    donnees.conditions_acceptees_le = new Date().toISOString();
    const fichiers = Object.fromEntries(Object.keys(PIECES).map(n => [n, f[n][0].filename]));
    const id = db.run('INSERT INTO financements(entreprise,email,telephone,donnees,fichiers) VALUES(?,?,?,?,?)',
      [donnees.entreprise, donnees.email, donnees.telephone, JSON.stringify(donnees), JSON.stringify(fichiers)]);
    sendMail({ to: donnees.email, subject: `${cfg.APP_NAME} : demande FIN-${id} reçue`, text: `Votre demande FIN-${id} est bien enregistrée.` });
    sendMail({ to: cfg.ORG_EMAIL, subject: `Nouvelle demande de financement FIN-${id}`, text: `${donnees.entreprise} (${donnees.telephone})` });
    page(req, res, 'Demande envoyée', `<div class="card"><h1>Demande envoyée ✅</h1><p>Votre référence : <b>FIN-${id}</b>. Notez-la.</p></div>`);
  });

  app.get('/admin/financements', need('admin'), (req, res) => {
    table();
    const rows = db.all('SELECT * FROM financements ORDER BY id DESC');
    page(req, res, 'Financements', `<h1>Demandes de financement</h1>${rows.map(r => `<div class="card"><a href="/admin/financements/${r.id}"><b>FIN-${r.id} · ${e(r.entreprise)}</b></a><br>${e(r.telephone)} · <span class="badge ${r.statut}">${r.statut.replace('_', ' ')}</span></div>`).join('') || '<p>Aucune demande.</p>'}`);
  });
  app.get('/admin/financements/:id', need('admin'), (req, res) => {
    table();
    const r = db.get('SELECT * FROM financements WHERE id=?', [req.params.id]);
    if (!r) return res.redirect('/admin/financements');
    const d = JSON.parse(r.donnees), f = JSON.parse(r.fichiers);
    page(req, res, 'FIN-' + r.id, `<h1>FIN-${r.id} · ${e(r.entreprise)}</h1><div class="card">${CHAMPS.map(([n, l]) => `<p><b>${l} :</b> ${e(d[n]) || '—'}</p>`).join('')}<p><b>Conditions acceptées le :</b> ${e(d.conditions_acceptees_le)}</p></div>
<div class="card">${Object.entries(PIECES).map(([n, l]) => `<p><a href="/admin/fichier/${e(f[n])}">📎 ${l}</a></p>`).join('')}</div>
<form method="post" class="card"><button name="statut" value="valide">Valider</button><button class="danger" name="statut" value="rejete">Rejeter</button></form>`);
  });
  app.post('/admin/financements/:id', need('admin'), (req, res) => {
    table();
    if (['valide', 'rejete'].includes(req.body.statut)) db.run('UPDATE financements SET statut=? WHERE id=?', [req.body.statut, req.params.id]);
    flash(req, 'ok', 'Statut mis à jour.');
    res.redirect('/admin/financements');
  });
};
