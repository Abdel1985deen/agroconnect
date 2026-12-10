(function () {
  var D = {
    'Bétail et volaille': 'Bovins|Chevaux|Élevage d\'animaux à fourrure|Gibier et oiseaux d\'élevage|Moutons et chèvres|Porcs|Produits laitiers|Reproducteurs|Veau|Volaille et œufs',
    'Céréales et oléagineux': 'Arachide|Avoine|Blé de printemps|Blé d\'hiver|Blé d\'hiver (biologique)|Canola|Céréales de printemps|Céréales mélangées|Épeautre d\'hiver (biologique)|Févérole|Haricot adzuki|Haricot blanc|Haricot canneberge|Haricot noir|Haricot rouge|Haricots japonais et autres|Lin|Maïs|Maïs à éclater|Maïs de semence|Millet|Moutarde|Orge|Pois sec|Sarrasin|Seigle|Sorgho|Soya|Tournesol|Triticale',
    'Cultures en serre, pépinière et floriculture': 'Arbres de Noël|Arbres et arbustes ornementaux|Fleurs|Gazon|Légumes de serre|Plantes à massif',
    'Cultures fourragères': 'Foin et pâturages|Fourrages céréaliers|Maïs à ensilage|Nouveaux semis pour les cultures fourragères',
    'Fruits, miel et abeilles': 'Abeilles|Abricot|Cerise douce|Cerise sure|Fraise|Miel|Nectarine|Pêche|Petits fruits et groseille|Poire|Pomme et pommiers|Prune|Raisin et vignes',
    'Légumes frais': 'Ail|Asperge|Aubergine|Betterave rouge|Brocoli|Carotte|Céleri|Céleri-rave|Chou|Chou de Chine|Chou vert|Chou-fleur|Choux de Bruxelles|Citrouille|Concombre|Courge|Échalote française|Épinard|Gourgane|Haricot vert ou jaune|Laitue|Maïs sucré|Melon|Melon d\'eau|Mesclun|Navet|Oignon de repiquage|Oignon de semis|Oignon d\'Espagne|Oignon jaune|Oignon vert|Panais|Patate douce|Petits pois|Poireaux|Poivron d\'Amérique|Poivron de spécialité|Poivron long|Pommes de terre|Radis|Rutabaga|Tomate|Zucchini',
    'Légumes de transformation': 'Betterave à sucre|Betterave rouge|Brocoli|Carotte|Céleri|Chou|Chou-fleur|Citrouille|Concombres - récolte manuelle|Concombres - récolte mécanique|Courge musquée|Haricot de Lima|Haricot vert ou jaune|Laitue|Maïs sucré|Panais|Petits pois|Poivron d\'Amérique|Poivron de spécialité|Poivron long|Pommes de terre|Rutabaga|Tomate',
    'Produits spéciaux': 'Chanvre|Cidre|Farine de poisson|Ginseng|Herbes et épices|Produits de l\'érable|Spiritueux|Terre à bois|Vin',
    'Tabac': 'Tabac Burley|Tabac jaune|Tabac noir'
  };
  var B = {
    "Tubercules et racines": "Manioc|Igname|Taro|Patate douce|Gari|Tapioca|Farine de manioc|Amidon de manioc|Gingembre|Curcuma",
    "Fruits tropicaux": "Ananas|Mangue|Banane plantain|Banane douce|Papaye|Orange|Mandarine|Citron|Pastèque|Avocat|Goyave|Noix de coco|Corossol",
    "Cultures de rente": "Anacarde (noix de cajou brute)|Noix de cajou décortiquées|Coton|Karité (amandes)|Beurre de karité|Palmier à huile|Huile de palme rouge|Huile d'arachide|Huile de coco|Cacao|Café|Soja|Sésame",
    "Pêche et aquaculture": "Tilapia|Silure|Poisson fumé|Poisson séché|Crevettes|Crabes",
    "Céréales et oléagineux": "Mil|Riz paddy|Riz blanc|Fonio|Niébé|Voandzou (pois de terre)|Sésame|Farine de maïs",
    "Légumes frais": "Gombo|Piment|Gboma (aubergine africaine)|Amarante (feuilles)|Corète potagère (crincrin)|Moringa|Oseille de Guinée (bissap)",
    "Bétail et volaille": "Poulet de chair|Poule pondeuse|Pintade|Canard|Lapin|Aulacode (agouti)|Escargots géants|Œufs",
    "Produits spéciaux": "Soumbala (graines de néré)|Poivre noir|Jus de bissap|Jus d'ananas|Jus de gingembre"
  };
  Object.keys(B).forEach(function (k) { D[k] = (D[k] || "").length ? D[k] + "|" + B[k] : B[k]; });
  var tous = [];
  Object.keys(D).forEach(function (k) { D[k] = D[k].split('|').filter(function (x, i, a) { return a.indexOf(x) === i; }); tous = tous.concat(D[k]); });
  tous = tous.filter(function (x, i) { return tous.indexOf(x) === i; }).sort();
  document.querySelectorAll('form').forEach(function (f, n) {
    var nom = f.querySelector('input[name="nom"]'), cat = f.querySelector('select[name="categorie"]');
    if (!nom || !cat) return;
    var dl = document.createElement('datalist');
    dl.id = 'produits-' + n;
    nom.setAttribute('list', dl.id);
    nom.setAttribute('autocomplete', 'off');
    f.appendChild(dl);
    function remplir() {
      var liste = D[cat.value] || tous;
      dl.innerHTML = '';
      liste.forEach(function (p) { var o = document.createElement('option'); o.value = p; dl.appendChild(o); });
    }
    cat.addEventListener('change', remplir);
    remplir();
  });
})();
