import {
  SessionUser,
  UserRole,
  buildSessionCookie,
  hashPassword,
  signSessionToken,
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

interface RegisterBody {
  name?: string;
  phone?: string;
  email?: string;
  pin?: string;
  password?: string;
  role?: string;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext) {
  try {
    const parsed = await parseJsonBody<RegisterBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: CORS_HEADERS }
      );
    }

    const body = parsed.data;
    const name = sanitizeText(body.name, 100);
    const rawPhone = sanitizePhone(body.phone, "");
    const phone = rawPhone ? normalizePhoneKey(rawPhone) : null;
    const emailRaw = sanitizeText(body.email, 160).toLowerCase();
    const email = emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
      ? emailRaw
      : null;

    if (!name || name.length < 2) {
      return Response.json(
        { ok: false, error: "Please enter your name (at least 2 characters)." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!phone && !email) {
      return Response.json(
        { ok: false, error: "Please provide a valid phone number or email address." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const secret = typeof body.pin === "string" && body.pin.trim().length > 0
      ? body.pin.trim()
      : typeof body.password === "string"
        ? body.password.trim()
        : "";

    if (body.pin !== undefined && body.pin !== "") {
      if (!/^\d{4,6}$/.test(secret)) {
        return Response.json(
          { ok: false, error: "PIN must be 4 to 6 digits." },
          { status: 400, headers: CORS_HEADERS }
        );
      }
    } else if (secret.length < 4 || secret.length > 128) {
      return Response.json(
        { ok: false, error: "Password or PIN must be at least 4 characters." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Self-registration defaults to 'owner' or 'worker' (never elevates to 'admin')
    const role: UserRole = body.role === "worker" ? "worker" : "owner";
    const id = `user-${crypto.randomUUID()}`;
    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (sql) {
      const existing = await sql`
        SELECT id FROM users
        WHERE (${phone}::text IS NOT NULL AND phone = ${phone})
           OR (${email}::text IS NOT NULL AND LOWER(email) = ${email})
        LIMIT 1
      `;
      if (existing.length > 0) {
        return Response.json(
          { ok: false, error: "An account with that phone or email already exists." },
          { status: 409, headers: CORS_HEADERS }
        );
      }

      const passwordHash = await hashPassword(secret);
      await sql`
        INSERT INTO users (id, name, phone, email, password_hash, role)
        VALUES (${id}, ${name}, ${phone}, ${email}, ${passwordHash}, ${role})
      `;
    }

    const user: SessionUser = { id, name, phone, email, role };
    const token = await signSessionToken(user, context.env);
    const cookie = buildSessionCookie(token, context.request.url);

    return Response.json(
      { ok: true, user, database },
      {
        status: 201,
        headers: {
          ...CORS_HEADERS,
          "Set-Cookie": cookie,
        },
      }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Unable to complete registration." },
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
