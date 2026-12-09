(function () {
  var ancien = document.querySelector('.pub');
  if (!ancien) return;
  var style = document.createElement('style');
  style.textContent = '.pub.alt{position:relative;overflow:hidden;background:#f6f7f9!important;height:230px;animation:none;padding:0}' +
    '@media(min-width:1200px){.pub.alt{position:fixed}}' +
    '.alt canvas{position:absolute;inset:0;width:100%;height:100%}' +
    '.alt svg{position:relative;width:min(70%,200px);height:190px;margin-top:10px;overflow:visible;animation:altfloat 6s ease-in-out 3s infinite}' +
    '.alt .s{stroke-width:4;stroke-linejoin:round;stroke-dasharray:100;stroke-dashoffset:100;fill-opacity:0;animation:altdraw 1.6s ease var(--d) forwards,altfill .8s ease calc(var(--d) + 1.2s) forwards}' +
    '.alt .n{fill:#0A2D5E;stroke:#0A2D5E}.alt .b{fill:#0B6DB5;stroke:#0B6DB5}' +
    '.alt .shine{animation:altshine 4.5s ease-in-out 3.4s infinite;transform:skewX(-20deg)}' +
    '.alt small{position:absolute;right:8px;bottom:5px;color:#4a5d78}' +
    '@keyframes altdraw{to{stroke-dashoffset:0}}@keyframes altfill{to{fill-opacity:1}}' +
    '@keyframes altshine{0%{transform:translateX(0) skewX(-20deg)}55%,100%{transform:translateX(1400px) skewX(-20deg)}}' +
    '@keyframes altfloat{0%,100%{transform:translateY(0);filter:drop-shadow(0 6px 10px rgba(11,109,181,.15))}50%{transform:translateY(-8px);filter:drop-shadow(0 14px 18px rgba(11,109,181,.3))}}' +
    '@media(prefers-reduced-motion:reduce){.alt *{animation:none!important}.alt .s{stroke-dashoffset:0;fill-opacity:1}.alt .shine{display:none}}';
  document.head.appendChild(style);
  var formes = ['485,137 543,137 679,370 617,370 513,197 318,530 252,530', '513,268 584,390 497,392 421,528 357,530', '545,412 706,412 736,466 578,466'];
  var trace = formes.map(function (p, i) { return '<polygon class="s ' + (i === 1 ? 'b' : 'n') + '" pathLength="100" style="--d:' + [0.2, 0.7, 1.1][i] + 's" points="' + p + '"/>'; }).join('');
  var a = document.createElement('a');
  a.className = 'pub alt';
  a.href = 'https://altechinnov.netlify.app/fr/';
  a.target = '_blank'; a.rel = 'noopener';
  a.setAttribute('aria-label', 'Publicité ALTECH INNOV');
  a.innerHTML = '<canvas></canvas><svg viewBox="240 125 510 420"><defs><linearGradient id="altg"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="altk">' +
    formes.map(function (p) { return '<polygon points="' + p + '"/>'; }).join('') + '</clipPath></defs>' + trace +
    '<g clip-path="url(#altk)"><rect class="shine" x="0" y="100" width="140" height="800" fill="url(#altg)"/></g></svg><small>Publicité</small>';
  ancien.replaceWith(a);
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  var c = a.querySelector('canvas'), x = c.getContext('2d'), w = c.width = a.clientWidth, h = c.height = a.clientHeight, P = [];
  for (var i = 0; i < 28; i++) P.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5 });
  (function t() {
    x.clearRect(0, 0, w, h);
    P.forEach(function (p, i) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      x.fillStyle = 'rgba(11,109,181,.55)'; x.beginPath(); x.arc(p.x, p.y, 2, 0, 6.28); x.fill();
      P.slice(i + 1).forEach(function (q) {
        var d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 90) { x.strokeStyle = 'rgba(11,109,181,' + 0.2 * (1 - d / 90) + ')'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
      });
    });
    requestAnimationFrame(t);
  })();
})();
