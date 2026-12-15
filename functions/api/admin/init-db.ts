import {
  DEMO_ADMIN_PIN,
  getAuthSecret,
  getSessionFromRequest,
} from "../../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  getDatabaseMode,
  getSql,
  parseJsonBody,
} from "../../_lib/db";

const CORS_HEADERS = buildCorsHeaders("POST, OPTIONS");

interface InitDbBody {
  pin?: string;
  secret?: string;
}

interface CountRow {
  count: number;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext) {
  try {
    const session = await getSessionFromRequest(context.request, context.env);
    const isAdminSession = session?.role === "admin";

    let body: InitDbBody = {};
    const contentLength = context.request.headers.get("content-length");
    const hasBody = contentLength !== "0";

    if (hasBody) {
      const cloned = context.request.clone();
      const rawText = await cloned.text();
      if (rawText.trim().length > 0) {
        const parsed = await parseJsonBody<InitDbBody>(context.request);
        if (!parsed.ok) {
          return Response.json(
            { ok: false, error: parsed.error },
            { status: parsed.status, headers: CORS_HEADERS }
          );
        }
        body = parsed.data;
      }
    }

    const providedPin = typeof body.pin === "string" ? body.pin.trim() : "";
    const providedSecret =
      typeof body.secret === "string" ? body.secret.trim() : "";

    const envAuthSecret = context.env?.AUTH_SECRET?.trim() ?? "";
    const effectiveSecret = getAuthSecret(context.env);

    const isPinValid = providedPin === DEMO_ADMIN_PIN;
    const isSecretValid =
      providedSecret.length > 0 &&
      ((envAuthSecret.length > 0 && providedSecret === envAuthSecret) ||
        providedSecret === effectiveSecret);

    if (!isAdminSession && !isPinValid && !isSecretValid) {
      return Response.json(
        {
          ok: false,
          error:
            "Unauthorized. Provide Admin PIN (4040), AUTH_SECRET, or sign in as Admin.",
        },
        { status: 401, headers: CORS_HEADERS }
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
        { status: 200, headers: CORS_HEADERS }
      );
    }

    // 1. Create all 5 operational tables idempotently
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT UNIQUE,
        email TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('admin', 'owner', 'worker')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT users_contact_required CHECK (phone IS NOT NULL OR email IS NOT NULL)
      )
    `;

    await sql`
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
        admin_whatsapp TEXT NOT NULL DEFAULT '+971 56 936 6806',
        data_source TEXT NOT NULL DEFAULT 'real' CHECK (data_source IN ('real', 'test', 'simulated')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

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

    // 2. Create indexes idempotently
    await sql`CREATE INDEX IF NOT EXISTS idx_farms_data_source ON farms (data_source)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_meter_readings_farm_recorded ON meter_readings (farm_id, recorded_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_meter_readings_data_source ON meter_readings (data_source)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_valve_sos_farm_created ON valve_sos_alerts (farm_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_valve_sos_status ON valve_sos_alerts (status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_farm_created ON whatsapp_messages (farm_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_data_source ON whatsapp_messages (data_source)`;

    // 3. Idempotent seed inserts (ON CONFLICT DO NOTHING)
    await sql`
      INSERT INTO users (id, name, phone, email, password_hash, role)
      VALUES (
        'user-admin-dhafra',
        'Dhafra Admin',
        '+971569366806',
        'admin@dhafra.ae',
        'pbkdf2_sha256$100000$4468616672613230323653616c743031$6c84088220d7ba017c4631b57757c521675056b423010674f444b24d36a017dc',
        'admin'
      )
      ON CONFLICT DO NOTHING
    `;

    await sql`
      INSERT INTO farms (
        id, slug, name, short_name, region, palm_count, mode, salinity, language,
        worker_name, worker_phone, meter_id, admin_whatsapp, data_source
      )
      VALUES
        (
          'al-mazrouei', 'al-mazrouei',
          'Al Mazrouei Date Farm — Mezaira''a, Liwa', 'Al Mazrouei Farm',
          'Mezaira''a, Liwa Oasis', 313, 'drip', 'high', 'ur',
          'Demo Worker', '+971 50 000 0000', 'DEMO-METER-01', '+971 56 936 6806', 'simulated'
        ),
        (
          'al-mansoori', 'al-mansoori',
          'Al Mansoori Oasis Farm — Qasr Al Sarab Rd', 'Al Mansoori Oasis',
          'Qasr Al Sarab Corridor, Liwa', 420, 'bubbler', 'medium', 'hi',
          'Demo Worker 2', '+971 50 000 0001', 'DEMO-METER-02', '+971 56 936 6806', 'simulated'
        ),
        (
          'al-dhaheri', 'al-dhaheri',
          'Al Dhaheri Heritage Grove — Arada, Al Dhafra', 'Al Dhaheri Grove',
          'Arada, Al Dhafra', 215, 'flood', 'high', 'ar',
          'Demo Worker 3', '+971 50 000 0002', 'DEMO-METER-03', '+971 56 936 6806', 'simulated'
        ),
        (
          'al-qubaisi', 'al-qubaisi',
          'Al Qubaisi Palm Estate — Hameem, Liwa', 'Al Qubaisi Estate',
          'Hameem, Liwa Crescent', 380, 'drip', 'low', 'en',
          'Demo Worker 4', '+971 50 000 0003', 'DEMO-METER-04', '+971 56 936 6806', 'simulated'
        ),
        (
          'al-suwaidi', 'al-suwaidi',
          'Al Suwaidi Desert Orchard — Madinat Zayed', 'Al Suwaidi Orchard',
          'Madinat Zayed, Al Dhafra', 265, 'bubbler', 'medium', 'ur',
          'Demo Worker 5', '+971 50 000 0004', 'DEMO-METER-05', '+971 56 936 6806', 'simulated'
        )
      ON CONFLICT DO NOTHING
    `;

    await sql`
      INSERT INTO meter_readings (
        id, farm_id, meter_id, register_m3, pumped_litres, saved_litres, source, data_source, recorded_at
      )
      VALUES
        ('ocr-init-1-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4864.0, 29716, 64184, 'WhatsApp Photo', 'simulated', '2026-12-11T07:15:00Z'),
        ('ocr-init-2-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4660.8, 29128, 64772, 'WhatsApp Photo', 'simulated', '2026-12-04T07:10:00Z'),
        ('ocr-init-3-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4450.4, 29422, 64478, 'WhatsApp Photo', 'simulated', '2026-11-27T07:05:00Z'),
        ('ocr-init-1-al-mansoori', 'al-mansoori', 'DEMO-METER-02', 6313.4, 30542, 95458, 'WhatsApp Photo', 'simulated', '2026-12-11T07:20:00Z'),
        ('ocr-init-1-al-dhaheri', 'al-dhaheri', 'DEMO-METER-03', 3190.1, 29972, 34528, 'WhatsApp Photo', 'simulated', '2026-12-11T07:25:00Z'),
        ('ocr-init-1-al-qubaisi', 'al-qubaisi', 'DEMO-METER-04', 5075.8, 21109, 92891, 'WhatsApp Photo', 'simulated', '2026-12-11T07:30:00Z'),
        ('ocr-init-1-al-suwaidi', 'al-suwaidi', 'DEMO-METER-05', 3952.5, 19271, 60229, 'WhatsApp Photo', 'simulated', '2026-12-11T07:35:00Z')
      ON CONFLICT DO NOTHING
    `;

    // 4. Fetch live table counts
    const [uRows, fRows, mRows, sRows, wRows] = (await Promise.all([
      sql`SELECT COUNT(*)::int AS count FROM users`,
      sql`SELECT COUNT(*)::int AS count FROM farms`,
      sql`SELECT COUNT(*)::int AS count FROM meter_readings`,
      sql`SELECT COUNT(*)::int AS count FROM valve_sos_alerts`,
      sql`SELECT COUNT(*)::int AS count FROM whatsapp_messages`,
    ])) as CountRow[][];

    return Response.json(
      {
        ok: true,
        mode: "neon_live",
        counts: {
          users: Number(uRows[0]?.count ?? 0),
          farms: Number(fRows[0]?.count ?? 0),
          meter_readings: Number(mRows[0]?.count ?? 0),
          valve_sos_alerts: Number(sRows[0]?.count ?? 0),
          whatsapp_messages: Number(wRows[0]?.count ?? 0),
        },
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database initialization failed.";
    return Response.json(
      { ok: false, error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: "POST, OPTIONS" },
    }
  );
}
