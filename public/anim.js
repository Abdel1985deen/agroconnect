(function () {
  var f = document.querySelector('footer');
  if (!f) return;
  var d = document.createElement('div');
  d.className = 'defile';
  d.innerHTML = '<span>🌾 Producteurs • 🛒 Acheteurs • 🏦 Financement • 💼 Investisseurs • 🤝 Partenaires — Agro Connect vous met en relation</span>';
  f.before(d);
})();
