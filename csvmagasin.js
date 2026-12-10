const multer = require('multer');

module.exports = ({ app, db, e, flash, page }) => {
  const MAX = 1000;
  const televerse = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 } }).single('csv');
  const mw = (req, res, next) => televerse(req, res, err => {
    if (!err) return next();
    flash(req, 'err', 'Fichier refusé (1 Mo maximum).');
    res.redirect(req.get('referer') || '/');
  });

  const table = texte => {
    const t = String(texte).replace(/^\uFEFF/, '');
    const l1 = t.split(/\r?\n/).find(x => x.trim()) || '';
    const n = c => l1.split(c).length;
    const sep = n(';') >= n('\t') && n(';') >= n(',') ? ';' : n('\t') >= n(',') ? '\t' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    row.push(cur); rows.push(row);
    return rows.filter(r => r.some(x => x.trim()));
  };
  const prix = x => { const n = Math.round(parseFloat(String(x).replace(/[\s\u00a0]|f\s?cfa/gi, '').replace(',', '.'))); return n > 0 ? n : 0; };

  const catalogue = (texte, fichier) => {
    let rows = [];
    if (fichier && fichier.buffer) rows = rows.concat(table(fichier.buffer.toString('utf8')));
    if (texte && String(texte).trim()) rows = rows.concat(table(texte));
    if (rows.length && rows[0].length > 1 && !prix(rows[0][1])) rows.shift();
    const articles = [], vus = new Set(); let ignorees = 0;
    rows.forEach(r => {
      const nom = String(r[0] || '').trim().slice(0, 80), p = prix(r[1]);
      if (!nom || !p || vus.has(nom.toLowerCase()) || articles.length >= MAX) { ignorees++; return; }
      vus.add(nom.toLowerCase());
      articles.push({ nom, prix: p, unite: String(r[2] || 'unité').trim().slice(0, 20) || 'unité' });
    });
    return { articles, ignorees };
  };

  const importer = (id, articles, remplacer) => {
    if (remplacer) db.run('DELETE FROM articles WHERE magasin_id=?', [id]);
    articles.forEach(a => {
      const x = remplacer ? null : db.get('SELECT id FROM articles WHERE magasin_id=? AND LOWER(nom)=LOWER(?)', [id, a.nom]);
      if (x) db.run('UPDATE articles SET prix=?, unite=? WHERE id=?', [a.prix, a.unite, x.id]);
      else db.run('INSERT INTO articles(magasin_id,nom,prix,unite) VALUES(?,?,?,?)', [id, a.nom, a.prix, a.unite]);
    });
    return articles.length;
  };

  const bloc = m => {
    const c = db.get('SELECT COUNT(*) n FROM articles WHERE magasin_id=?', [m.id]);
    return `<div class="card"><h2>📦 Mettre à jour mes produits</h2><p>${c ? c.n : 0} produits en vente. Importez un fichier CSV (nom ; prix hors taxe ; unité) :
<a href="/modele-produits.csv">télécharger le modèle</a>.</p>
<form method="post" action="/produits-magasin/${e(m.jeton)}" enctype="multipart/form-data"><input type="file" name="csv" accept=".csv,text/csv" required>
<label><input type="checkbox" name="remplacer"> Remplacer tout mon catalogue (supprime les produits absents du fichier)</label><button>Importer</button></form></div>`;
  };

  app.get('/modele-produits.csv', (req, res) => {
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="modele-produits.csv"' });
    res.send('\uFEFFnom;prix_ht;unite\r\nRiz 25 kg;18000;sac\r\nHuile végétale 5 L;6500;bidon\r\nSucre 1 kg;900;kg\r\n');
  });
  app.post('/produits-magasin/:jeton', mw, (req, res) => {
    const m = db.get('SELECT * FROM magasins WHERE jeton=?', [req.params.jeton]);
    if (!m) return res.redirect('/');
    const lu = catalogue('', req.file);
    if (!lu.articles.length) flash(req, 'err', 'Aucun produit valide dans le fichier (colonnes : nom ; prix ; unité).');
    else {
      const n = importer(m.id, lu.articles, !!req.body.remplacer);
      flash(req, 'ok', `${n} produit(s) importé(s)` + (lu.ignorees ? `, ${lu.ignorees} ligne(s) ignorée(s)` : '') + '.');
    }
    res.redirect('/magasin/' + m.jeton);
  });

  return { mw, catalogue, importer, bloc };
};
