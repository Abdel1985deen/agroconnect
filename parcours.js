module.exports = (app, { db, v, page, need }) => {
  const e = v.esc;
  const projets = () => {
    try { return db.all('SELECT * FROM financements ORDER BY id DESC').map(r => ({ ...r, d: JSON.parse(r.donnees) })); }
    catch (err) { return []; }
  };
  const etape = p => p.statut === 'rejete' ? 'Rejeté' : p.statut === 'en_attente' ? 'Dossier à l’étude' : p.d.etape === 'encours' ? 'Financement en cours' : 'En attente de financement';
  const GROUPES = ['Dossier à l’étude', 'En attente de financement', 'Financement en cours', 'Rejeté'];
  const choix = (titre, texte, url, bouton) => `<div class="card"><h2>${titre}</h2><p>${texte}</p><a class="btn" href="${url}">${bouton}</a></div>`;

  app.get('/producteurs', (req, res) => page(req, res, 'Producteur', `<h1>Vous êtes producteur</h1>
${choix('🛒 Vendre simplement', 'Inscrivez votre entreprise et publiez vos produits.', '/inscription/producteur', 'Vendre mes produits')}
${choix('🏦 Demande de financement', 'Déposez votre projet avec vos pièces.', '/financement?demande=1', 'Demander un financement')}
<p><a href="/suivi">Suivre une inscription vendeur déjà envoyée</a></p>`));

  const PROFILS = { acheteur: ['Acheteur', '/acheter'], vendeur: ['Producteur vendeur (vendre simplement)', '/inscription/producteur'], finance: ['Producteur en recherche de financement', '/financement?demande=1'], investisseur: ['Devenir investisseur', '/investir'], supermarche: ['Supermarché', '/inscription/supermarche'], partenaire: ['Partenaire', '/partenaire'], client: ['Client simple (acheter dans un supermarché)', '/supermarches'] };
  app.get('/orientation', (req, res) => res.redirect(Object.hasOwn(PROFILS, req.query.profil) ? PROFILS[req.query.profil][1] : '/connexion'));
  app.get('/connexion', (req, res, next) => {
    const bloc = `<form action="/orientation" class="card"><h2>Nouveau ? Choisissez votre profil</h2><label>Vous êtes<select name="profil" required><option value="">Choisir…</option>${Object.entries(PROFILS).map(([k, p]) => `<option value="${k}">${p[0]}</option>`).join('')}</select></label><button>Continuer</button></form><p><b>Déjà un compte ? Connectez-vous ci-dessous.</b></p>`;
    const send = res.send.bind(res);
    res.send = html => send(String(html).replace('<main>', () => '<main>' + bloc));
    next();
  });

  app.get('/financement', (req, res, next) => {
    if (req.query.demande) return next();
    const u = req.session.user, tous = projets();
    if (u && u.role === 'admin') return res.redirect('/admin/financements');
    const miens = u ? tous.filter(p => p.email.toLowerCase() === u.email.toLowerCase()) : [];
    page(req, res, 'Financement', `<h1>🏦 Financement</h1><a class="btn" href="/financement?demande=1">Faire une demande</a>
${miens.length ? `<h2>Suivi de mon dossier</h2>${miens.map(p => `<div class="card"><b>FIN-${p.id} · ${e(p.d.produit)}</b><br>${etape(p)}</div>`).join('')}` : '<p>Le suivi du dossier apparaît ici une fois votre dossier validé et votre espace ouvert.</p>'}
<h2>Les projets</h2><div class="stats">${GROUPES.slice(1).map(g => `<div class="stat"><b>${tous.filter(p => etape(p) === g).length}</b>${g}</div>`).join('')}</div>`);
  });

  app.get('/admin/financements', need('admin'), (req, res) => {
    const tous = projets();
    page(req, res, 'Financements', `<h1>Projets de financement</h1>${GROUPES.map(g => {
      const liste = tous.filter(p => etape(p) === g);
      return `<h2>${g} (${liste.length})</h2>${liste.map(p => `<div class="card"><a href="/admin/financements/${p.id}"><b>FIN-${p.id} · ${e(p.entreprise)}</b></a><br>${e(p.d.produit)} · ${Number(p.d.montant).toLocaleString('fr-FR')} FCFA
${p.statut === 'valide' ? `<form method="post" action="/admin/financements/${p.id}/etape"><button name="etape" value="${p.d.etape === 'encours' ? 'attente' : 'encours'}">${p.d.etape === 'encours' ? 'Remettre en attente' : 'Passer en cours de financement'}</button></form>` : ''}</div>`).join('') || '<p>Aucun.</p>'}`;
    }).join('')}`);
  });
  app.post('/admin/financements/:id/etape', need('admin'), (req, res) => {
    const p = projets().find(x => String(x.id) === req.params.id);
    if (p && p.statut === 'valide') {
      p.d.etape = req.body.etape === 'encours' ? 'encours' : 'attente';
      db.run('UPDATE financements SET donnees=? WHERE id=?', [JSON.stringify(p.d), p.id]);
    }
    res.redirect('/admin/financements');
  });
  app.get('/inscription', (req, res) => page(req, res, 'S’inscrire', `<h1>S’inscrire</h1><form action="/orientation" class="card"><label>Vous êtes<select name="profil" required><option value="">Choisir…</option>${Object.entries(PROFILS).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select></label><button>Continuer</button></form>`));

};
