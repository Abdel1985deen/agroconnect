const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const FILE = path.join(__dirname, 'data', 'agroconnect.db');
let db;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL, nom TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS producteurs(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, entreprise TEXT, responsable TEXT,
  email TEXT, telephone TEXT, ville TEXT, categorie TEXT, description TEXT,
  statut TEXT DEFAULT 'en_attente', motif_rejet TEXT,
  operateur TEXT, reference_paiement TEXT, preuve_path TEXT, paiement_statut TEXT DEFAULT 'en_attente',
  created_at TEXT DEFAULT (datetime('now')), validated_at TEXT);
CREATE TABLE IF NOT EXISTS documents(
  id INTEGER PRIMARY KEY AUTOINCREMENT, producteur_id INTEGER, type TEXT, filename TEXT);
CREATE TABLE IF NOT EXISTS acheteurs(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, entreprise TEXT, type TEXT,
  ville TEXT, telephone TEXT, description TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS produits(
  id INTEGER PRIMARY KEY AUTOINCREMENT, producteur_id INTEGER, nom TEXT, description TEXT,
  categorie TEXT, prix INTEGER, unite TEXT, delai_livraison TEXT, image_path TEXT,
  actif INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS interets(
  id INTEGER PRIMARY KEY AUTOINCREMENT, produit_id INTEGER, acheteur_id INTEGER,
  created_at TEXT DEFAULT (datetime('now')), UNIQUE(produit_id, acheteur_id));
CREATE TABLE IF NOT EXISTS offres(
  id INTEGER PRIMARY KEY AUTOINCREMENT, produit_id INTEGER, acheteur_id INTEGER, quantite INTEGER,
  prix_propose INTEGER, message TEXT, statut TEXT DEFAULT 'en_attente',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS annuaire(
  id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT, type TEXT, description TEXT, site TEXT,
  email TEXT, telephone TEXT, adresse TEXT, actif INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS demandes(
  id INTEGER PRIMARY KEY AUTOINCREMENT, producteur_id INTEGER, type TEXT, titre TEXT, message TEXT,
  montant INTEGER, part_capital INTEGER, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS envois(
  id INTEGER PRIMARY KEY AUTOINCREMENT, demande_id INTEGER, structure_id INTEGER,
  statut TEXT DEFAULT 'a_transmettre', reponse TEXT, transmis_le TEXT);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, producteur_id INTEGER, acheteur_id INTEGER,
  from_role TEXT, contenu TEXT, created_at TEXT DEFAULT (datetime('now')));
`;

async function init() {
  const SQL = await initSqlJs();
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  db = fs.existsSync(FILE) ? new SQL.Database(fs.readFileSync(FILE)) : new SQL.Database();
  db.exec(SCHEMA);
  save();
}
function save() { fs.writeFileSync(FILE, Buffer.from(db.export())); }
const clean = p => p.map(x => (x === undefined ? null : x));

function all(sql, p = []) {
  const st = db.prepare(sql);
  st.bind(clean(p));
  const rows = [];
  while (st.step()) rows.push(st.getAsObject());
  st.free();
  return rows;
}
const get = (sql, p = []) => all(sql, p)[0];
function run(sql, p = []) {
  db.run(sql, clean(p));
  const id = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
  save();
  return id;
}
module.exports = { init, all, get, run };
