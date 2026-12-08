(function () {
  var icones = { '/catalogue': '🧺', '/producteurs': '🌾', '/acheter': '🛒', '/investir': '💼', '/financement': '🏦', '/connexion': '🔐', '/admin': '📁', '/admin/demandes': '📨', '/admin/relations': '🤝', '/admin/financements': '🏦', '/admin/annuaire': '📚', '/producteur': '🏠', '/producteur/produits': '📦', '/producteur/offres': '🏷️', '/producteur/interesses': '⭐', '/producteur/messages': '💬', '/producteur/developpement': null, '/acheteur': '🏠', '/acheteur/messages': '💬', '/deconnexion': '🚪' };
  document.querySelectorAll('nav a').forEach(function (a) {
    var i = icones[a.getAttribute('href')];
    if (!i) return;
    var s = document.createElement('span');
    s.className = 'ico'; s.textContent = i; a.prepend(s);
  });
  if (location.pathname.indexOf('/admin') === 0) return;
  var pubs = [
    ['📣', 'Votre publicité ici', 'Espace réservé aux partenaires', '/', '#7b2ff7,#f107a3'],
    ['💼', 'Devenez investisseur', 'Présentez votre offre', '/investir', '#0061ff,#00b4d8'],
    ['🏦', 'Besoin de financement ?', 'Déposez votre projet', '/financement', '#e65c00,#f9a825']
  ];
  var bloc = document.createElement('a'), n = 0;
  bloc.className = 'pub';
  function montrer() {
    var p = pubs[n++ % pubs.length];
    bloc.href = p[3];
    bloc.style.background = 'linear-gradient(135deg,' + p[4] + ')';
    bloc.innerHTML = '<span class="ico">' + p[0] + '</span><b>' + p[1] + '</b>' + p[2] + '<br><small>Publicité</small>';
  }
  montrer(); setInterval(montrer, 5000);
  document.querySelector('main').after(bloc);
})();


(function () {
  var f = document.querySelector('footer');
  if (!f || location.pathname.indexOf('/admin') === 0) return;
  var s = document.createElement('section');
  s.className = 'partenaire';
  s.innerHTML = '<b>Développons ensemble l’agroalimentaire</b><br><a href="/partenaire">Devenir partenaire de Agro Connect</a>';
  f.before(s);
})();
