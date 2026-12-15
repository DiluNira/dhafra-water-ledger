import {
  DEMO_ADMIN_PIN,
  DEMO_ADMIN_USER,
  SessionUser,
  UserRole,
  buildSessionCookie,
  signSessionToken,
  verifyPassword,
} from "../../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  getDatabaseMode,
  getSql,
  normalizePhoneKey,
  parseJsonBody,
  sanitizePhone,
  sanitizeText,
} from "../../_lib/db";

const CORS_HEADERS = buildCorsHeaders("POST, OPTIONS");

interface LoginBody {
  phone?: string;
  email?: string;
  pin?: string;
  password?: string;
}

interface DbUserRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  password_hash: string;
  role: UserRole;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext) {
  try {
    const parsed = await parseJsonBody<LoginBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: CORS_HEADERS }
      );
    }

    const body = parsed.data;
    const rawPhone = sanitizePhone(body.phone, "");
    const phone = rawPhone ? normalizePhoneKey(rawPhone) : null;
    const emailRaw = sanitizeText(body.email, 160).toLowerCase();
    const email = emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
      ? emailRaw
      : null;

    const secret =
      typeof body.pin === "string" && body.pin.trim().length > 0
        ? body.pin.trim()
        : typeof body.password === "string"
          ? body.password.trim()
          : "";

    if ((!phone && !email) || !secret) {
      return Response.json(
        { ok: false, error: "Phone or email and PIN/password are required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);
    let user: SessionUser | null = null;

    if (sql) {
      const rows = (await sql`
        SELECT id, name, phone, email, password_hash, role
        FROM users
        WHERE (${phone}::text IS NOT NULL AND phone = ${phone})
           OR (${email}::text IS NOT NULL AND LOWER(email) = ${email})
        LIMIT 1
      `) as DbUserRow[];

      const row = rows[0];
      if (!row) {
        return Response.json(
          { ok: false, error: "Invalid phone/email or PIN/password." },
          { status: 401, headers: CORS_HEADERS }
        );
      }

      const valid = await verifyPassword(secret, row.password_hash);
      if (!valid) {
        return Response.json(
          { ok: false, error: "Invalid phone/email or PIN/password." },
          { status: 401, headers: CORS_HEADERS }
        );
      }

      user = {
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        role: row.role,
      };
    } else {
      // Graceful demo_fallback mode when DATABASE_URL is unset
      const matchesAdmin =
        (phone === DEMO_ADMIN_USER.phone || email === DEMO_ADMIN_USER.email) &&
        secret === DEMO_ADMIN_PIN;

      if (matchesAdmin) {
        user = DEMO_ADMIN_USER;
      } else if (secret.length >= 4) {
        user = {
          id: `demo-${phone ?? email}`,
          name: email ? email.split("@")[0] : "Farm Owner (Demo)",
          phone,
          email,
          role: "owner",
        };
      } else {
        return Response.json(
          { ok: false, error: "Invalid credentials." },
          { status: 401, headers: CORS_HEADERS }
        );
      }
    }

    const token = await signSessionToken(user, context.env);
    const cookie = buildSessionCookie(token, context.request.url);

    return Response.json(
      { ok: true, user, database },
      {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Set-Cookie": cookie,
        },
      }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Unable to sign in right now." },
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
    { status: 405, headers: { ...CORS_HEADERS, Allow: "POST, OPTIONS" } }
  );
}
