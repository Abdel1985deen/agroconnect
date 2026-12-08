# Agro Connect
Plateforme de mise en relation producteurs/transformateurs ⇄ grossistes, supermarchés, redistributeurs.

## Lancer sous Termux
    pkg update && pkg install nodejs -y
    cd ~/agroconnect && npm install
    export ADMIN_PASSWORD='VotreMotDePasse' SESSION_SECRET='phrase-secrete'
    npm start
Ouvrir http://localhost:3000 — admin : /connexion (e-mail ADMIN_EMAIL).

## Parcours
1. Producteur : /inscription/producteur (documents + preuve de paiement 20 000 FCFA)
2. Admin : /admin → ouvre le dossier, vérifie documents et preuve, valide → identifiants générés
3. Producteur : produits, offres, intéressés, messages
4. Acheteur : /inscription/acheteur → catalogue, intérêt, offres, messages

## Module « Développer mon entreprise » (menu producteur)
- Partenaires, distributeurs, actionnaires/investisseurs, financement : le producteur décrit son besoin,
  les structures de l'annuaire adaptées sont présélectionnées, la demande est enregistrée.
- Admin : /admin/demandes (transmission par e-mail ou manuelle, saisie des réponses) et /admin/annuaire
  (compléter e-mails/téléphones, ajouter ou masquer des structures).
- L'annuaire initial (annuaire-seed.js) vient de sources publiques ; complétez les coordonnées avant d'envoyer.
