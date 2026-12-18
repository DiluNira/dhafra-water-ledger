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

interface RequestInviteBody {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext) {
  try {
    const parsed = await parseJsonBody<RequestInviteBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: CORS_HEADERS }
      );
    }

    const body = parsed.data;
    const name = sanitizeText(body.name, 100);
    const emailRaw = sanitizeText(body.email, 160).toLowerCase();
    const email =
      emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
        ? emailRaw
        : null;
    const rawPhone = sanitizePhone(body.phone, "");
    const phone = rawPhone ? normalizePhoneKey(rawPhone) : null;
    const role = body.role === "worker" ? "worker" : "owner";

    if (!name || name.length < 2) {
      return Response.json(
        { ok: false, error: "Please enter your name (at least 2 characters)." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!email) {
      return Response.json(
        { ok: false, error: "Please enter a valid email address so we can send your invite code." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const id = `invreq-${crypto.randomUUID()}`;
    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (sql) {
      await sql`
        CREATE TABLE IF NOT EXISTS invite_requests (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT,
          role TEXT NOT NULL DEFAULT 'owner',
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        INSERT INTO invite_requests (id, name, email, phone, role, status)
        VALUES (${id}, ${name}, ${email}, ${phone}, ${role}, 'pending')
      `;
    }

    // Send confirmation email via Resend if RESEND_API_KEY is configured in Cloudflare secrets
    let emailSent = false;
    const resendKey = (context.env?.RESEND_API_KEY ?? "").trim();
    const fromEmail =
      (context.env?.RESEND_FROM_EMAIL ?? "").trim() ||
      "Dhafra Water Ledger <onboarding@resend.dev>";

    if (resendKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: "Thank you for registering — Dhafra Water Ledger",
            text: `Hello ${name},\n\nThank you for registering for Dhafra Water Ledger. We will send your invite code after inspection.\n\n— Team 404: Footprint Not Found`,
          }),
        });
        emailSent = res.ok;
      } catch {
        emailSent = false;
      }
    }

    return Response.json(
      {
        ok: true,
        id,
        database,
        emailSent,
        message:
          "Thank you for registering — we will send your invite code after inspection.",
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Unable to submit registration request." },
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
