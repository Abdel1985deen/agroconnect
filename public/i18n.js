(function () {
  var L = ['fr', 'en', 'es', 'ru', 'de'];
  var T = `Catalogue|Catalogue|Catálogo|Каталог|Katalog
Producteur|Producer|Productor|Производитель|Erzeuger
Acheteur|Buyer|Comprador|Покупатель|Käufer
Devenir investisseur|Become an investor|Ser inversor|Стать инвестором|Investor werden
Financement|Funding|Financiación|Финансирование|Finanzierung
Connexion|Log in|Iniciar sesión|Вход|Anmelden
Producteurs locaux ⇄ Grossistes & supermarchés|Local producers ⇄ Wholesalers & supermarkets|Productores locales ⇄ Mayoristas y supermercados|Местные производители ⇄ Оптовики и супермаркеты|Lokale Erzeuger ⇄ Großhändler & Supermärkte
Inscrivez votre entreprise de production ou de transformation alimentaire, faites valider votre dossier et trouvez des clients professionnels.|Register your food production or processing business, get your file approved and find professional customers.|Registre su empresa de producción o transformación de alimentos, valide su expediente y encuentre clientes profesionales.|Зарегистрируйте пищевое предприятие, пройдите проверку и найдите деловых клиентов.|Registrieren Sie Ihren Lebensmittelbetrieb, lassen Sie Ihre Unterlagen prüfen und finden Sie Geschäftskunden.
Je suis producteur|I am a producer|Soy productor|Я производитель|Ich bin Erzeuger
Je suis acheteur|I am a buyer|Soy comprador|Я покупатель|Ich bin Käufer
producteurs validés|approved producers|productores validados|проверенных производителей|geprüfte Erzeuger
produits en ligne|products online|productos en línea|товаров онлайн|Produkte online
acheteurs inscrits|registered buyers|compradores inscritos|покупателей|registrierte Käufer
Comment ça marche ?|How does it work?|¿Cómo funciona?|Как это работает?|Wie funktioniert es?
Vous êtes producteur|You are a producer|Usted es productor|Вы производитель|Sie sind Erzeuger
Vendre mes produits|Sell my products|Vender mis productos|Продавать товары|Meine Produkte verkaufen
Demander un financement|Apply for funding|Solicitar financiación|Подать заявку на финансирование|Finanzierung beantragen
Faire une demande|Apply|Solicitar|Подать заявку|Antrag stellen
Nouveau ? Choisissez votre profil|New here? Choose your profile|¿Nuevo? Elija su perfil|Впервые? Выберите профиль|Neu? Wählen Sie Ihr Profil
Vous êtes|You are|Usted es|Вы|Sie sind
Producteur vendeur (vendre simplement)|Producer selling products|Productor vendedor|Производитель-продавец|Erzeuger und Verkäufer
Producteur en recherche de financement|Producer seeking funding|Productor que busca financiación|Производитель, ищущий финансирование|Erzeuger auf Finanzierungssuche
S'inscrire|Sign up|Registrarse|Регистрация|Registrieren
Supermarchés|Supermarkets|Supermercados|Супермаркеты|Supermärkte
Continuer|Continue|Continuar|Продолжить|Weiter
Envoyer|Send|Enviar|Отправить|Senden
Envoyer ma demande|Send my application|Enviar mi solicitud|Отправить заявку|Antrag senden
Choisir…|Choose…|Elegir…|Выбрать…|Wählen…
E-mail|Email|Correo electrónico|Эл. почта|E-Mail
Téléphone / WhatsApp|Phone / WhatsApp|Teléfono / WhatsApp|Телефон / WhatsApp|Telefon / WhatsApp
Ville / pays|City / country|Ciudad / país|Город / страна|Stadt / Land
Devenir partenaire de Agro Connect|Become an Agro Connect partner|Ser socio de Agro Connect|Стать партнёром Agro Connect|Partner von Agro Connect werden`;
  var langue = 'fr';
  try { langue = localStorage.getItem('langue') || 'fr'; } catch (e) {}
  var i = L.indexOf(langue);
  var choix = document.createElement('select');
  choix.setAttribute('aria-label', 'Langue');
  choix.style.cssText = 'width:auto;float:right;padding:5px';
  ['Français', 'English', 'Español', 'Русский', 'Deutsch'].forEach(function (n, k) { choix.add(new Option(n, L[k], false, k === i)); });
  choix.onchange = function () { try { localStorage.setItem('langue', choix.value); } catch (e) {} location.reload(); };
  var norme = function (s) { return s.replace(/’/g, "'").trim(); };
  if (i > 0) {
    var D = {};
    T.split('\n').forEach(function (ligne) { var c = ligne.split('|'); D[norme(c[0])] = c[i]; });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var brut = norme(n.nodeValue), etoile = / \*$/.test(brut) ? ' *' : '', cle = brut.replace(/ \*$/, '');
      if (Object.prototype.hasOwnProperty.call(D, cle)) n.nodeValue = D[cle] + etoile;
    }
    document.documentElement.lang = langue;
  }
  var h = document.querySelector('header');
  if (h) h.prepend(choix);
})();
