-- Baza D1 sklepu sezonowe3d.pl (odpowiednik tabel z Supabase).
-- JSON trzymany jako tekst, wartości logiczne jako 0/1, daty jako tekst ISO (UTC).
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  collection TEXT,
  kind TEXT DEFAULT 'simple',
  position INTEGER DEFAULT 0,
  visible INTEGER DEFAULT 1,
  title TEXT,
  description TEXT DEFAULT '',
  note TEXT DEFAULT '',
  price REAL DEFAULT 0,
  stock_name TEXT,
  colors TEXT DEFAULT '[]',
  default_color TEXT,
  variants TEXT DEFAULT '[]',
  set_count INTEGER,
  set_piece TEXT,
  images TEXT DEFAULT '{}',
  visual TEXT,
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  allow_mix INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  customer TEXT,
  contact TEXT,
  notes TEXT,
  status TEXT DEFAULT 'W kolejce',
  items TEXT,
  notified_at TEXT,
  paid_at TEXT,
  urgent INTEGER DEFAULT 0,
  email TEXT,
  customer_notified_at TEXT,
  delivery TEXT DEFAULT 'pickup',
  locker_code TEXT,
  locker_address TEXT,
  shipping_cost REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS shop_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS shop_shipping (
  id INTEGER PRIMARY KEY DEFAULT 1,
  enabled INTEGER DEFAULT 1,
  price REAL DEFAULT 15,
  blik_phone TEXT,
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS filament_purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bought_on TEXT DEFAULT (date('now')),
  name TEXT,
  spools INTEGER DEFAULT 1,
  unit_price REAL,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS filament_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paid_on TEXT DEFAULT (date('now')),
  amount REAL,
  note TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Numer zamówienia (zamiast sekwencji order_number_seq)
CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT OR IGNORE INTO counters (name, value) VALUES ('order', 1000);

-- Licznik zmian dla odświeżania panelu (zamiast Realtime)
CREATE TABLE IF NOT EXISTS changes (tbl TEXT PRIMARY KEY, v INTEGER NOT NULL DEFAULT 0, last_id TEXT);
