const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'inventory.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT,
  address TEXT
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT,
  address TEXT
);

-- Generic trackable unit: a raw material bundle, a WIP container, or a finished-goods box.
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qr_code TEXT UNIQUE NOT NULL,
  item_type TEXT NOT NULL CHECK(item_type IN ('raw_material','wip','finished_good')),
  name TEXT NOT NULL,
  grade TEXT,
  supplier_id INTEGER REFERENCES suppliers(id),
  stage TEXT DEFAULT 'raw_material',
  status TEXT DEFAULT 'pending' CHECK(status IN ('accepted','rejected','pending')),
  quantity REAL NOT NULL DEFAULT 0,
  unit TEXT DEFAULT 'pcs',
  weight_per_unit REAL,
  location TEXT,
  reorder_level REAL DEFAULT 0,
  customer_id INTEGER REFERENCES customers(id),
  parent_qr TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER REFERENCES items(id),
  qr_code TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('inward','outward','transfer','consumption','production','dispatch','adjustment','rejection')),
  quantity_change REAL NOT NULL,
  quantity_after REAL NOT NULL,
  from_stage TEXT,
  to_stage TEXT,
  from_location TEXT,
  to_location TEXT,
  accepted_qty REAL,
  rejected_qty REAL,
  operator TEXT,
  notes TEXT,
  timestamp TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  po_no TEXT UNIQUE NOT NULL,
  supplier_id INTEGER REFERENCES suppliers(id),
  material_name TEXT,
  grade TEXT,
  quantity REAL,
  unit TEXT DEFAULT 'kg',
  rate REAL,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending','partially_received','received','cancelled')),
  order_date TEXT DEFAULT (datetime('now')),
  expected_date TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS dispatches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dispatch_no TEXT UNIQUE NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  dispatch_date TEXT DEFAULT (datetime('now')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS dispatch_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dispatch_id INTEGER REFERENCES dispatches(id),
  item_id INTEGER REFERENCES items(id),
  qr_code TEXT,
  quantity REAL
);

CREATE INDEX IF NOT EXISTS idx_items_qr ON items(qr_code);
CREATE INDEX IF NOT EXISTS idx_txn_qr ON transactions(qr_code);

-- General fixed asset register: furniture, electronics, IT equipment, appliances, etc.
CREATE TABLE IF NOT EXISTS asset_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  prefix TEXT UNIQUE NOT NULL,
  icon TEXT DEFAULT 'box'
);

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT UNIQUE NOT NULL,
  qr_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category_id INTEGER REFERENCES asset_categories(id),
  description TEXT,
  brand TEXT,
  model TEXT,
  serial_number TEXT,
  condition TEXT DEFAULT 'good' CHECK(condition IN ('new','good','fair','damaged','retired')),
  status TEXT DEFAULT 'in_use' CHECK(status IN ('in_use','in_storage','under_repair','retired','lost')),
  location TEXT,
  assigned_to TEXT,
  purchase_date TEXT,
  purchase_value REAL,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS asset_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER REFERENCES assets(id),
  uid TEXT NOT NULL,
  action TEXT NOT NULL,
  from_value TEXT,
  to_value TEXT,
  notes TEXT,
  timestamp TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_assets_uid ON assets(uid);
CREATE INDEX IF NOT EXISTS idx_assets_qr ON assets(qr_code);
CREATE INDEX IF NOT EXISTS idx_asset_logs_uid ON asset_logs(uid);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

db.prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('scan_pin', '1234')`).run();

const defaultCategories = [
  ['Furniture', 'FUR', 'armchair'],
  ['Electronics', 'ELE', 'cpu'],
  ['IT Equipment', 'ITE', 'laptop'],
  ['Office Appliances', 'APP', 'plug'],
  ['Tools & Machinery', 'TLM', 'wrench'],
  ['Others', 'OTH', 'package'],
];
const insertCat = db.prepare('INSERT OR IGNORE INTO asset_categories (name, prefix, icon) VALUES (?,?,?)');
for (const c of defaultCategories) insertCat.run(...c);

// One-time migration: earlier versions stored emoji in `icon` — remap any
// rows still holding one of those to the new icon-key scheme.
const EMOJI_TO_KEY = {
  '🪑': 'armchair', '🌀': 'cpu', '💻': 'laptop', '🔌': 'plug',
  '🛠': 'wrench', '📦': 'package', '◆': 'box',
};
const updateIcon = db.prepare('UPDATE asset_categories SET icon = ? WHERE id = ?');
for (const row of db.prepare('SELECT id, icon FROM asset_categories').all()) {
  if (EMOJI_TO_KEY[row.icon]) updateIcon.run(EMOJI_TO_KEY[row.icon], row.id);
}

module.exports = db;
