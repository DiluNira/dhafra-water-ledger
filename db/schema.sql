-- Dhafra Water Ledger — Neon Serverless Postgres Schema
-- Every operational table includes `data_source` ('real' | 'test' | 'simulated')
-- so real user pilots, QA test runs, and demo simulations stay cleanly separated.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('admin', 'owner', 'worker')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_contact_required CHECK (phone IS NOT NULL OR email IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS farms (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Liwa, Al Dhafra',
  palm_count INTEGER NOT NULL CHECK (palm_count >= 1 AND palm_count <= 50000),
  mode TEXT NOT NULL DEFAULT 'drip' CHECK (mode IN ('drip', 'bubbler', 'flood')),
  salinity TEXT NOT NULL DEFAULT 'high' CHECK (salinity IN ('low', 'medium', 'high')),
  language TEXT NOT NULL DEFAULT 'ur' CHECK (language IN ('ur', 'hi', 'ar', 'en')),
  worker_name TEXT NOT NULL DEFAULT 'Farm Worker',
  worker_phone TEXT NOT NULL DEFAULT '+971 50 000 0000',
  meter_id TEXT NOT NULL DEFAULT 'METER-01',
  admin_whatsapp TEXT NOT NULL DEFAULT '+971 50 000 0000',
  data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meter_readings (
  id TEXT PRIMARY KEY,
  farm_id TEXT NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  meter_id TEXT NOT NULL,
  register_m3 DOUBLE PRECISION NOT NULL CHECK (register_m3 >= 0),
  pumped_litres INTEGER NOT NULL CHECK (pumped_litres >= 0),
  saved_litres INTEGER NOT NULL DEFAULT 0 CHECK (saved_litres >= 0),
  source TEXT NOT NULL DEFAULT 'WhatsApp Photo',
  data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS valve_sos_alerts (
  id TEXT PRIMARY KEY,
  farm_id TEXT NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  zone TEXT NOT NULL,
  issue TEXT NOT NULL,
  matched_supplier TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dispatched', 'resolved')),
  data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id TEXT PRIMARY KEY,
  farm_id TEXT REFERENCES farms(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  phone TEXT NOT NULL,
  intent TEXT NOT NULL DEFAULT 'runtime',
  body TEXT NOT NULL,
  reply_text TEXT NOT NULL DEFAULT '',
  data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farms_data_source ON farms (data_source);
CREATE INDEX IF NOT EXISTS idx_meter_readings_farm_recorded ON meter_readings (farm_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_meter_readings_data_source ON meter_readings (data_source);
CREATE INDEX IF NOT EXISTS idx_valve_sos_farm_created ON valve_sos_alerts (farm_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_valve_sos_status ON valve_sos_alerts (status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_farm_created ON whatsapp_messages (farm_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_data_source ON whatsapp_messages (data_source);
