// Configuration générale — modifiez ici ou via des variables d'environnement
module.exports = {
  APP_NAME: 'Agro Connect',
  ORG_NAME: 'ALTECH INNOV',
  ORG_EMAIL: 'altechinnov.bj@gmail.com',
  FRAIS_DOSSIER: 5500,
  PAIEMENTS: [
    { operateur: 'Celtiis Cash', numero: '0141186899', titulaire: 'ALAO ABDEL HAFIZI CHAMSON DEEN' },
    { operateur: 'MTN MoMo', numero: '0167698516', titulaire: 'ALAO ABDEL HAFIZI CHAMSON DEEN' }
  ],
  CATEGORIES: ['Bétail et volaille', 'Céréales et oléagineux', 'Cultures en serre, pépinière et floriculture', 'Cultures fourragères',
    'Fruits, miel et abeilles', 'Légumes frais', 'Légumes de transformation', 'Produits spéciaux', 'Tabac', 'Tubercules et racines', 'Fruits tropicaux', 'Cultures de rente', 'Pêche et aquaculture',
    'Céréales et farines', 'Fruits et légumes transformés', 'Huiles et corps gras', 'Produits laitiers',
    'Viandes et poissons', 'Épices et condiments', 'Boissons et jus', 'Produits avicoles', 'Autres'],
  TYPES_ACHETEUR: ['Grossiste', 'Supermarché', 'Redistributeur', 'Restaurant / Hôtel', 'Autre'],
  UNITES: ['kg', 'sac', 'litre', 'carton', 'pièce', 'tonne'],
  DEV_TYPES: {
    partenaire: { icon: '🤝', titre: 'Partenaires', desc: 'Organismes d\'appui, chambres, agences d\'export et coopération qui accompagnent les PME.' },
    distributeur: { icon: '🚚', titre: 'Distributeurs', desc: 'Supermarchés, chaînes de distribution et acheteurs inscrits (grossistes, redistributeurs).' },
    investisseur: { icon: '📈', titre: 'Actionnaires & investisseurs', desc: 'Fonds de capital-investissement et institutions prêtes à entrer au capital de votre PME.' },
    financement: { icon: '🏦', titre: 'Financement & garanties', desc: 'Banques, microfinance, fonds de garantie et bailleurs pour financer votre expansion.' }
  },
  PORT: process.env.PORT || 3000,
  SESSION_SECRET: process.env.SESSION_SECRET || require('crypto').randomBytes(32).toString('hex'),
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'altechinnov.bj@gmail.com',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || require('crypto').randomBytes(12).toString('hex'),
  SMTP_HOST: process.env.SMTP_HOST || '',      // ex: smtp.gmail.com
  SMTP_USER: process.env.SMTP_USER || '',      // ex: altechinnov.bj@gmail.com
  SMTP_PASS: process.env.SMTP_PASS || ''       // mot de passe d'application Gmail
};
