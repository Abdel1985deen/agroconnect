// Annuaire initial des structures susceptibles de s'intéresser aux PME agroalimentaires au Bénin.
// Compilé à partir de sources publiques (AFD, BEI, GIZ, PNUD, gouv.bj, presse économique, 2026).
// ⚠️ Les coordonnées (e-mail, téléphone) ne sont renseignées que lorsqu'elles ont été trouvées dans une
// source officielle. Complétez-les depuis /admin/annuaire avant de transmettre des demandes.
const T = (nom, type, description, extra = {}) => ({ nom, type, description, site: '', email: '', telephone: '', adresse: '', ...extra });
const PROFINA = 'Institution financière partenaire du projet ProFinA (coopération allemande GIZ) pour le financement des exploitations et PME agro-industrielles.';
const BANQUE_AFD = 'Banque partenaire d\'un projet de l\'AFD visant à ouvrir le financement bancaire aux TPE/PME béninoises.';

module.exports = [
  // ---- Actionnaires / investisseurs ----
  T('Idawa Capital', 'investisseur', 'Premier fonds de private equity du Bénin, porté par la CDC Bénin et Investisseurs & Partenaires (I&P). Cible les PME locales avec du capital patient et un accompagnement stratégique.'),
  T('CDC Bénin (Caisse des Dépôts et Consignations)', 'investisseur', 'Institution publique qui investit des ressources de long terme et finance les PME (fonds d\'investissement, souscription au fonds Enko PME en septembre 2026).'),
  T('Enko Capital – fonds Enko PME', 'investisseur', 'Gestionnaire panafricain. Le fonds Enko PME investit dans des PME d\'Afrique de l\'Ouest ; la CDC Bénin y a souscrit le 11 septembre 2026.'),
  T('Fonds MORINGA', 'investisseur', 'Fonds d\'investissement régional cité parmi les fonds soutenus en capital par le groupe AFD. Vérifier sa politique d\'investissement et ses tickets.'),

  // ---- Financement & appui financier ----
  T('FNDA – Fonds National de Développement Agricole', 'financement', 'Mécanisme public de financement et de garantie pour les exploitations agricoles et les entreprises agro-industrielles.'),
  T('FIGPME – Fonds d\'investissement et de garantie des PME', 'financement', 'Créé par l\'État béninois en 2024 ; offre des garanties aux institutions financières sur leur clientèle PME. Agrément BCEAO annoncé en octobre 2026.'),
  T('BIIC (banque) et partenariat BEI', 'financement', 'Partenariat avec la Banque européenne d\'investissement pour financer les PME et mid-caps des chaînes de valeur agricoles intégrées.'),
  T('Banque européenne d\'investissement (BEI)', 'financement', 'Finance les chaînes de valeur agroalimentaires béninoises via des banques partenaires (initiative Global Gateway).', { site: 'https://www.eib.org' }),
  T('Groupe AFD – Agence française de développement (Cotonou)', 'financement', 'Appuie l\'ADPME et le financement des TPE/PME béninoises (lignes de crédit, garanties, fonds d\'investissement).', { adresse: '1506 Boulevard de la Marina, 01 BP 38 Cotonou', telephone: '+229 21 31 35 80', site: 'https://www.afd.fr' }),
  T('PADME', 'financement', PROFINA),
  T('FECECAM', 'financement', PROFINA),
  T('SIAN\'SON', 'financement', PROFINA),
  T('ALIDE', 'financement', PROFINA),
  T('RENACA', 'financement', PROFINA),
  T('UNACREP', 'financement', PROFINA),
  T('PEBCO', 'financement', PROFINA),
  T('CESCA', 'financement', PROFINA),
  T('Agrifinance', 'financement', PROFINA),
  T('Coris Bank International (Bénin)', 'financement', PROFINA),
  T('Société Générale Bénin (SGB)', 'financement', BANQUE_AFD),
  T('Bank of Africa (BOA) Bénin', 'financement', BANQUE_AFD),
  T('Orabank Bénin', 'financement', BANQUE_AFD),

  // ---- Partenaires (appui, export, accompagnement, coopération) ----
  T('APIEx – Agence de Promotion des Investissements et des Exportations', 'partenaire', 'Promeut les investissements et les exportations, soutient le label « Made in Bénin » et accompagne les entreprises vers de nouveaux marchés.', { email: 'contact@apiex.bj', telephone: '+229 21 31 86 50', site: 'https://apiex.bj' }),
  T('ADPME – Agence de Développement des PME', 'partenaire', 'Guichet unique des PME créé en 2022 : oriente et accompagne les petites et moyennes entreprises.'),
  T('CCI Bénin – Chambre de Commerce et d\'Industrie', 'partenaire', 'Représentation des entreprises, mise en relation commerciale, salons et missions d\'affaires.'),
  T('CNAB – Chambre Nationale d\'Agriculture du Bénin', 'partenaire', 'Organisation professionnelle du monde agricole : filières, producteurs, transformateurs.'),
  T('CNPB – Conseil National du Patronat du Bénin', 'partenaire', 'Organisation patronale : réseau d\'entreprises et plaidoyer pour le secteur privé.'),
  T('GIZ – Projet ProFinA (financement agricole)', 'partenaire', 'Coopération allemande : renforce les PME agro-industrielles (gestion, accès au crédit) avec des institutions financières partenaires.'),
  T('PNUD – Projet PDAB (agribusiness)', 'partenaire', 'Projet de développement de l\'agribusiness au Bénin (appui à des centaines d\'entrepreneurs). Vérifier s\'il est toujours actif.'),
  T('LuxDev – Agence luxembourgeoise de coopération', 'partenaire', 'Bailleur important au Bénin, actif dans l\'accès au financement agricole en zone rurale.'),

  // ---- Distributeurs (grande distribution) ----
  T('Erevan Bénin', 'distributeur', 'Principale chaîne de distribution du pays (hypermarché à Cotonou), selon les sources commerciales publiques.'),
  T('Attidza', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('CBND', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Étoile', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Mayfair', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Megamart', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Starlight', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Unidis', 'distributeur', 'Chaîne de supermarchés active au Bénin.'),
  T('Yamaya Supermarché', 'distributeur', 'Chaîne de supermarchés active au Bénin.')
];
