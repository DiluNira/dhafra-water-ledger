-- Dhafra Water Ledger — Neon Postgres Schema (with Real Row-Level Security)
-- Run this in Neon SQL Editor or via POST /api/admin/init-db

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('admin', 'owner', 'farmer', 'worker')),
  farm_id TEXT,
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
  mode TEXT NOT NULL DEFAULT 'drip' CHECK (mode IN ('drip', 'bubbler', 'flood', 'hose')),
  salinity TEXT NOT NULL DEFAULT 'high' CHECK (salinity IN ('tap', 'low', 'medium', 'high')),
  language TEXT NOT NULL DEFAULT 'ur' CHECK (language IN ('ur', 'hi', 'ar', 'en')),
  worker_name TEXT NOT NULL DEFAULT 'Farm Worker',
  worker_phone TEXT NOT NULL DEFAULT '+971 50 000 0000',
  meter_id TEXT NOT NULL DEFAULT 'METER-01',
  admin_whatsapp TEXT NOT NULL DEFAULT '+971 50 000 0000',
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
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

-- Single-use anti-bot challenge nonces (replay protection)
CREATE TABLE IF NOT EXISTS auth_challenge_nonces (
  nonce TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- DB-backed sliding-window rate limits for login & registration
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  bucket_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_farms_data_source ON farms (data_source);
CREATE INDEX IF NOT EXISTS idx_farms_owner_user_id ON farms (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_meter_readings_farm_recorded ON meter_readings (farm_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_meter_readings_data_source ON meter_readings (data_source);
CREATE INDEX IF NOT EXISTS idx_valve_sos_farm_created ON valve_sos_alerts (farm_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_valve_sos_status ON valve_sos_alerts (status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_farm_created ON whatsapp_messages (farm_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_data_source ON whatsapp_messages (data_source);
CREATE INDEX IF NOT EXISTS idx_auth_challenge_nonces_expires ON auth_challenge_nonces (expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_key_created ON auth_rate_limits (bucket_key, created_at DESC);

-- ============================================================================
-- REAL POSTGRES ROW-LEVEL SECURITY (RLS) — ENABLED AND FORCED ON ALL TENANT TABLES
-- Session variables set transaction-locally via set_config(..., true):
--   app.user_id, app.user_role, app.farm_id, app.auth_lookup
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_admin_all ON users;
CREATE POLICY users_admin_all ON users
  FOR ALL
  USING (current_setting('app.user_role', true) = 'admin')
  WITH CHECK (current_setting('app.user_role', true) = 'admin');

DROP POLICY IF EXISTS users_self_select ON users;
CREATE POLICY users_self_select ON users
  FOR SELECT
  USING (id = current_setting('app.user_id', true));

DROP POLICY IF EXISTS users_self_update ON users;
CREATE POLICY users_self_update ON users
  FOR UPDATE
  USING (id = current_setting('app.user_id', true))
  WITH CHECK (id = current_setting('app.user_id', true));

DROP POLICY IF EXISTS users_auth_lookup ON users;
CREATE POLICY users_auth_lookup ON users
  FOR SELECT
  USING (current_setting('app.auth_lookup', true) = '1');

DROP POLICY IF EXISTS users_auth_register ON users;
CREATE POLICY users_auth_register ON users
  FOR INSERT
  WITH CHECK (current_setting('app.auth_lookup', true) = '1');

ALTER TABLE farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE farms FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS farms_admin_all ON farms;
CREATE POLICY farms_admin_all ON farms
  FOR ALL
  USING (current_setting('app.user_role', true) = 'admin')
  WITH CHECK (current_setting('app.user_role', true) = 'admin');

DROP POLICY IF EXISTS farms_public_demo_select ON farms;
CREATE POLICY farms_public_demo_select ON farms
  FOR SELECT
  USING (data_source = 'simulated');

DROP POLICY IF EXISTS farms_tenant_isolation ON farms;
CREATE POLICY farms_tenant_isolation ON farms
  FOR ALL
  USING (
    owner_user_id = current_setting('app.user_id', true)
    OR id = current_setting('app.farm_id', true)
  )
  WITH CHECK (
    owner_user_id = current_setting('app.user_id', true)
    OR id = current_setting('app.farm_id', true)
  );

ALTER TABLE meter_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE meter_readings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meter_readings_admin_all ON meter_readings;
CREATE POLICY meter_readings_admin_all ON meter_readings
  FOR ALL
  USING (current_setting('app.user_role', true) = 'admin')
  WITH CHECK (current_setting('app.user_role', true) = 'admin');

DROP POLICY IF EXISTS meter_readings_public_demo_select ON meter_readings;
CREATE POLICY meter_readings_public_demo_select ON meter_readings
  FOR SELECT
  USING (data_source = 'simulated');

DROP POLICY IF EXISTS meter_readings_tenant_isolation ON meter_readings;
CREATE POLICY meter_readings_tenant_isolation ON meter_readings
  FOR ALL
  USING (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = meter_readings.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = meter_readings.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  );

ALTER TABLE valve_sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE valve_sos_alerts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS valve_sos_admin_all ON valve_sos_alerts;
CREATE POLICY valve_sos_admin_all ON valve_sos_alerts
  FOR ALL
  USING (current_setting('app.user_role', true) = 'admin')
  WITH CHECK (current_setting('app.user_role', true) = 'admin');

DROP POLICY IF EXISTS valve_sos_public_demo_select ON valve_sos_alerts;
CREATE POLICY valve_sos_public_demo_select ON valve_sos_alerts
  FOR SELECT
  USING (data_source = 'simulated');

DROP POLICY IF EXISTS valve_sos_tenant_isolation ON valve_sos_alerts;
CREATE POLICY valve_sos_tenant_isolation ON valve_sos_alerts
  FOR ALL
  USING (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = valve_sos_alerts.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = valve_sos_alerts.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  );

ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS whatsapp_messages_admin_all ON whatsapp_messages;
CREATE POLICY whatsapp_messages_admin_all ON whatsapp_messages
  FOR ALL
  USING (current_setting('app.user_role', true) = 'admin')
  WITH CHECK (current_setting('app.user_role', true) = 'admin');

DROP POLICY IF EXISTS whatsapp_messages_public_demo_select ON whatsapp_messages;
CREATE POLICY whatsapp_messages_public_demo_select ON whatsapp_messages
  FOR SELECT
  USING (data_source = 'simulated');

DROP POLICY IF EXISTS whatsapp_messages_tenant_isolation ON whatsapp_messages;
CREATE POLICY whatsapp_messages_tenant_isolation ON whatsapp_messages
  FOR ALL
  USING (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = whatsapp_messages.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  )
  WITH CHECK (
    farm_id = current_setting('app.farm_id', true)
    OR EXISTS (
      SELECT 1 FROM farms f
      WHERE f.id = whatsapp_messages.farm_id
        AND f.owner_user_id = current_setting('app.user_id', true)
    )
  );
