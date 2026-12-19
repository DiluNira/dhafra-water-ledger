import {
  constantTimeStringEqual,
  getAuthSecret,
  getSessionFromRequest,
  isAuthConfigError,
} from "../../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  getAdminWhatsAppConfig,
  getDatabaseMode,
  getSql,
  withRlsSql,
} from "../../_lib/db";

interface CountRow {
  count: number;
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("POST, OPTIONS", context?.request),
  });
}

export async function onRequestPost(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("POST, OPTIONS", context.request);
  try {
    // Strictly require authenticated admin session OR valid X-Setup-Token matching env.ADMIN_SETUP_TOKEN (fail closed 403)
    const session = await getSessionFromRequest(context.request, context.env);
    const isAdminSession = session?.role === "admin";

    const configuredSetupToken = context.env?.ADMIN_SETUP_TOKEN?.trim() ?? "";
    const providedSetupToken =
      context.request.headers.get("X-Setup-Token")?.trim() ?? "";
    const hasValidSetupToken = Boolean(
      configuredSetupToken &&
        !configuredSetupToken.startsWith("your_") &&
        providedSetupToken &&
        constantTimeStringEqual(providedSetupToken, configuredSetupToken)
    );

    if (!isAdminSession && !hasValidSetupToken) {
      return Response.json(
        {
          ok: false,
          error:
            "Forbidden. Sign in as Super Admin or supply a valid X-Setup-Token header.",
        },
        { status: 403, headers: corsHeaders }
      );
    }

    const mode = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (mode !== "neon_live" || !sql) {
      return Response.json(
        {
          ok: true,
          mode: "demo_fallback",
          message:
            "Add DATABASE_URL in Cloudflare Pages Environment Variables to activate Neon Postgres.",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // Fail-closed: verify AUTH_SECRET is configured properly in neon_live mode
    getAuthSecret(context.env);
    const adminWa = getAdminWhatsAppConfig(context.env);

    // 1. Create / migrate all operational + security tables idempotently
    await sql`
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
      )
    `;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS farm_id TEXT`;
    await sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`;
    await sql`ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'owner', 'farmer', 'worker'))`;

    await sql`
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
      )
    `;
    await sql`ALTER TABLE farms ADD COLUMN IF NOT EXISTS owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL`;
    await sql`ALTER TABLE farms DROP CONSTRAINT IF EXISTS farms_mode_check`;
    await sql`ALTER TABLE farms ADD CONSTRAINT farms_mode_check CHECK (mode IN ('drip', 'bubbler', 'flood', 'hose'))`;
    await sql`ALTER TABLE farms DROP CONSTRAINT IF EXISTS farms_salinity_check`;
    await sql`ALTER TABLE farms ADD CONSTRAINT farms_salinity_check CHECK (salinity IN ('tap', 'low', 'medium', 'high'))`;

    await sql`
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
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS valve_sos_alerts (
        id TEXT PRIMARY KEY,
        farm_id TEXT NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
        zone TEXT NOT NULL,
        issue TEXT NOT NULL,
        matched_supplier TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dispatched', 'resolved')),
        data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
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
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS auth_challenge_nonces (
        nonce TEXT PRIMARY KEY,
        expires_at TIMESTAMPTZ NOT NULL
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS auth_rate_limits (
        id BIGSERIAL PRIMARY KEY,
        bucket_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // 2. Indexes
    await sql`CREATE INDEX IF NOT EXISTS idx_farms_data_source ON farms (data_source)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_farms_owner_user_id ON farms (owner_user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_meter_readings_farm_recorded ON meter_readings (farm_id, recorded_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_meter_readings_data_source ON meter_readings (data_source)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_valve_sos_farm_created ON valve_sos_alerts (farm_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_valve_sos_status ON valve_sos_alerts (status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_farm_created ON whatsapp_messages (farm_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_data_source ON whatsapp_messages (data_source)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_auth_challenge_nonces_expires ON auth_challenge_nonces (expires_at)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_key_created ON auth_rate_limits (bucket_key, created_at DESC)`;

    // 3. Enable & FORCE Postgres Row-Level Security on all tenant tables + explicit policies
    await sql`ALTER TABLE users ENABLE ROW LEVEL SECURITY`;
    await sql`ALTER TABLE users FORCE ROW LEVEL SECURITY`;
    await sql`DROP POLICY IF EXISTS users_admin_all ON users`;
    await sql`CREATE POLICY users_admin_all ON users FOR ALL USING (current_setting('app.user_role', true) = 'admin') WITH CHECK (current_setting('app.user_role', true) = 'admin')`;
    await sql`DROP POLICY IF EXISTS users_self_select ON users`;
    await sql`CREATE POLICY users_self_select ON users FOR SELECT USING (id = current_setting('app.user_id', true))`;
    await sql`DROP POLICY IF EXISTS users_self_update ON users`;
    await sql`CREATE POLICY users_self_update ON users FOR UPDATE USING (id = current_setting('app.user_id', true)) WITH CHECK (id = current_setting('app.user_id', true))`;
    await sql`DROP POLICY IF EXISTS users_auth_lookup ON users`;
    await sql`CREATE POLICY users_auth_lookup ON users FOR SELECT USING (current_setting('app.auth_lookup', true) = '1')`;
    await sql`DROP POLICY IF EXISTS users_auth_register ON users`;
    await sql`CREATE POLICY users_auth_register ON users FOR INSERT WITH CHECK (current_setting('app.auth_lookup', true) = '1')`;

    await sql`ALTER TABLE farms ENABLE ROW LEVEL SECURITY`;
    await sql`ALTER TABLE farms FORCE ROW LEVEL SECURITY`;
    await sql`DROP POLICY IF EXISTS farms_admin_all ON farms`;
    await sql`CREATE POLICY farms_admin_all ON farms FOR ALL USING (current_setting('app.user_role', true) = 'admin') WITH CHECK (current_setting('app.user_role', true) = 'admin')`;
    await sql`DROP POLICY IF EXISTS farms_public_demo_select ON farms`;
    await sql`CREATE POLICY farms_public_demo_select ON farms FOR SELECT USING (data_source = 'simulated')`;
    await sql`DROP POLICY IF EXISTS farms_tenant_isolation ON farms`;
    await sql`CREATE POLICY farms_tenant_isolation ON farms FOR ALL USING (owner_user_id = current_setting('app.user_id', true) OR id = current_setting('app.farm_id', true)) WITH CHECK (owner_user_id = current_setting('app.user_id', true) OR id = current_setting('app.farm_id', true))`;

    await sql`ALTER TABLE meter_readings ENABLE ROW LEVEL SECURITY`;
    await sql`ALTER TABLE meter_readings FORCE ROW LEVEL SECURITY`;
    await sql`DROP POLICY IF EXISTS meter_readings_admin_all ON meter_readings`;
    await sql`CREATE POLICY meter_readings_admin_all ON meter_readings FOR ALL USING (current_setting('app.user_role', true) = 'admin') WITH CHECK (current_setting('app.user_role', true) = 'admin')`;
    await sql`DROP POLICY IF EXISTS meter_readings_public_demo_select ON meter_readings`;
    await sql`CREATE POLICY meter_readings_public_demo_select ON meter_readings FOR SELECT USING (data_source = 'simulated')`;
    await sql`DROP POLICY IF EXISTS meter_readings_tenant_isolation ON meter_readings`;
    await sql`CREATE POLICY meter_readings_tenant_isolation ON meter_readings FOR ALL USING (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = meter_readings.farm_id AND f.owner_user_id = current_setting('app.user_id', true))) WITH CHECK (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = meter_readings.farm_id AND f.owner_user_id = current_setting('app.user_id', true)))`;

    await sql`ALTER TABLE valve_sos_alerts ENABLE ROW LEVEL SECURITY`;
    await sql`ALTER TABLE valve_sos_alerts FORCE ROW LEVEL SECURITY`;
    await sql`DROP POLICY IF EXISTS valve_sos_admin_all ON valve_sos_alerts`;
    await sql`CREATE POLICY valve_sos_admin_all ON valve_sos_alerts FOR ALL USING (current_setting('app.user_role', true) = 'admin') WITH CHECK (current_setting('app.user_role', true) = 'admin')`;
    await sql`DROP POLICY IF EXISTS valve_sos_public_demo_select ON valve_sos_alerts`;
    await sql`CREATE POLICY valve_sos_public_demo_select ON valve_sos_alerts FOR SELECT USING (data_source = 'simulated')`;
    await sql`DROP POLICY IF EXISTS valve_sos_tenant_isolation ON valve_sos_alerts`;
    await sql`CREATE POLICY valve_sos_tenant_isolation ON valve_sos_alerts FOR ALL USING (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = valve_sos_alerts.farm_id AND f.owner_user_id = current_setting('app.user_id', true))) WITH CHECK (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = valve_sos_alerts.farm_id AND f.owner_user_id = current_setting('app.user_id', true)))`;

    await sql`ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY`;
    await sql`ALTER TABLE whatsapp_messages FORCE ROW LEVEL SECURITY`;
    await sql`DROP POLICY IF EXISTS whatsapp_messages_admin_all ON whatsapp_messages`;
    await sql`CREATE POLICY whatsapp_messages_admin_all ON whatsapp_messages FOR ALL USING (current_setting('app.user_role', true) = 'admin') WITH CHECK (current_setting('app.user_role', true) = 'admin')`;
    await sql`DROP POLICY IF EXISTS whatsapp_messages_public_demo_select ON whatsapp_messages`;
    await sql`CREATE POLICY whatsapp_messages_public_demo_select ON whatsapp_messages FOR SELECT USING (data_source = 'simulated')`;
    await sql`DROP POLICY IF EXISTS whatsapp_messages_tenant_isolation ON whatsapp_messages`;
    await sql`CREATE POLICY whatsapp_messages_tenant_isolation ON whatsapp_messages FOR ALL USING (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = whatsapp_messages.farm_id AND f.owner_user_id = current_setting('app.user_id', true))) WITH CHECK (farm_id = current_setting('app.farm_id', true) OR EXISTS (SELECT 1 FROM farms f WHERE f.id = whatsapp_messages.farm_id AND f.owner_user_id = current_setting('app.user_id', true)))`;

    // 4. Seed baseline records and read counts inside an admin RLS transaction
    const results = await withRlsSql(
      sql,
      { role: "admin", userId: "system-init" },
      (txn) => [
        txn`
          INSERT INTO users (id, name, phone, email, password_hash, role)
          VALUES (
            'user-admin-dhafra',
            'Dhafra Admin',
            ${adminWa.number},
            'admin@dhafra.ae',
            'pbkdf2_sha256$100000$4468616672613230323653616c743031$6c84088220d7ba017c4631b57757c521675056b423010674f444b24d36a017dc',
            'admin'
          )
          ON CONFLICT DO NOTHING
        `,
        txn`
          INSERT INTO farms (
            id, slug, name, short_name, region, palm_count, mode, salinity, language,
            worker_name, worker_phone, meter_id, admin_whatsapp, data_source
          )
          VALUES
            (
              'al-mazrouei', 'al-mazrouei',
              'Al Mazrouei Date Farm — Mezaira''a, Liwa', 'Al Mazrouei Farm',
              'Mezaira''a, Liwa Oasis', 313, 'drip', 'high', 'ur',
              'Demo Worker 1', '+971 50 000 0000', 'DEMO-METER-01', ${adminWa.display}, 'simulated'
            ),
            (
              'al-mansoori', 'al-mansoori',
              'Al Mansoori Oasis Grove — Madinat Zayed', 'Al Mansoori Grove',
              'Madinat Zayed, Al Dhafra', 420, 'bubbler', 'medium', 'hi',
              'Demo Worker 2', '+971 50 000 0001', 'DEMO-METER-02', ${adminWa.display}, 'simulated'
            )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            name = EXCLUDED.name,
            short_name = EXCLUDED.short_name,
            region = EXCLUDED.region,
            palm_count = EXCLUDED.palm_count,
            mode = EXCLUDED.mode,
            salinity = EXCLUDED.salinity,
            language = EXCLUDED.language,
            worker_name = EXCLUDED.worker_name,
            worker_phone = EXCLUDED.worker_phone,
            meter_id = EXCLUDED.meter_id,
            admin_whatsapp = EXCLUDED.admin_whatsapp,
            data_source = EXCLUDED.data_source
        `,
        txn`
          INSERT INTO meter_readings (
            id, farm_id, meter_id, register_m3, pumped_litres, saved_litres, source, data_source, recorded_at
          )
          VALUES
            ('ocr-init-1-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4864.0, 29716, 64184, 'WhatsApp Photo', 'simulated', '2026-12-11T07:15:00Z'),
            ('ocr-init-2-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4660.8, 29128, 64772, 'WhatsApp Photo', 'simulated', '2026-12-04T07:10:00Z'),
            ('ocr-init-3-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4450.4, 29422, 64478, 'WhatsApp Photo', 'simulated', '2026-11-27T07:05:00Z'),
            ('ocr-init-1-al-mansoori', 'al-mansoori', 'DEMO-METER-02', 6313.4, 30542, 95458, 'WhatsApp Photo', 'simulated', '2026-12-11T07:20:00Z')
          ON CONFLICT DO NOTHING
        `,
        txn`SELECT COUNT(*)::int AS count FROM users`,
        txn`SELECT COUNT(*)::int AS count FROM farms`,
        txn`SELECT COUNT(*)::int AS count FROM meter_readings`,
        txn`SELECT COUNT(*)::int AS count FROM valve_sos_alerts`,
        txn`SELECT COUNT(*)::int AS count FROM whatsapp_messages`,
      ]
    );

    const uRows = results[3] as unknown as CountRow[];
    const fRows = results[4] as unknown as CountRow[];
    const mRows = results[5] as unknown as CountRow[];
    const sRows = results[6] as unknown as CountRow[];
    const wRows = results[7] as unknown as CountRow[];

    return Response.json(
      {
        ok: true,
        mode: "neon_live",
        rlsEnabled: true,
        counts: {
          users: Number(uRows[0]?.count ?? 0),
          farms: Number(fRows[0]?.count ?? 0),
          meter_readings: Number(mRows[0]?.count ?? 0),
          valve_sos_alerts: Number(sRows[0]?.count ?? 0),
          whatsapp_messages: Number(wRows[0]?.count ?? 0),
        },
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (isAuthConfigError(err)) {
      return Response.json(
        { ok: false, error: "Server auth secret is not configured." },
        { status: 500, headers: corsHeaders }
      );
    }
    const message =
      err instanceof Error ? err.message : "Database initialization failed.";
    return Response.json(
      { ok: false, error: message },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions(context);
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: buildCorsHeaders("POST, OPTIONS", context.request, {
        Allow: "POST, OPTIONS",
      }),
    }
  );
}
