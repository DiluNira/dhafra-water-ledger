#!/usr/bin/env node
/**
 * Dhafra Water Ledger — Neon Serverless Postgres Setup & Bulk Importer
 *
 * Usage:
 *   DATABASE_URL="postgres://..." npm run db:setup
 *   DATABASE_URL="postgres://..." npm run db:setup -- --file ./my-real-data.json
 *   DATABASE_URL="postgres://..." npm run db:setup -- --file ./qa-data.json --skip-seed
 *
 * Supported JSON structure for --file:
 * {
 *   "data_source": "real" | "test" | "simulated",
 *   "users": [{ "id?", "name", "phone?", "email?", "password" | "pin" | "password_hash", "role?" }],
 *   "farms": [{ "id?", "slug?", "name", "short_name", "region?", "palm_count", "mode?", "salinity?", "language?", "worker_name?", "worker_phone?", "meter_id?", "admin_whatsapp?", "data_source?" }],
 *   "meter_readings": [{ "id?", "farm_id", "meter_id?", "register_m3", "pumped_litres", "saved_litres?", "source?", "data_source?", "recorded_at?" }],
 *   "valve_sos_alerts": [{ "id?", "farm_id", "zone", "issue", "matched_supplier?", "status?", "data_source?", "created_at?" }],
 *   "whatsapp_messages": [{ "id?", "farm_id?", "direction", "phone", "intent?", "body", "reply_text?", "data_source?", "created_at?" }]
 * }
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const VALID_SOURCES = new Set(["real", "test", "simulated"]);
const encoder = new TextEncoder();

function parseArgs(argv) {
  const args = { file: null, skipSeed: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--file" && argv[i + 1]) {
      args.file = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--file=")) {
      args.file = arg.slice("--file=".length);
    } else if (arg === "--skip-seed") {
      args.skipSeed = true;
    }
  }
  return args;
}

function splitSqlStatements(sqlText) {
  const cleaned = sqlText
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");
  return cleaned
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashSecret(secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$100000$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derivedBits))}`;
}

function slugify(input) {
  return String(input || "farm")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || `farm-${Date.now()}`;
}

async function runSqlFile(sql, relPath) {
  const absPath = path.join(REPO_ROOT, relPath);
  const content = fs.readFileSync(absPath, "utf8");
  const statements = splitSqlStatements(content);
  console.log(`Running ${relPath} (${statements.length} statements)...`);
  for (const stmt of statements) {
    await sql.query(stmt);
  }
  console.log(`  OK: ${relPath}`);
}

async function importJsonFile(sql, filePath) {
  const resolved = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Import file not found: ${resolved}`);
  }
  const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
  const defaultSource = VALID_SOURCES.has(raw.data_source)
    ? raw.data_source
    : "real";

  let counts = {
    users: 0,
    farms: 0,
    meter_readings: 0,
    valve_sos_alerts: 0,
    whatsapp_messages: 0,
  };

  if (Array.isArray(raw.users)) {
    for (const u of raw.users) {
      const id = u.id || `user-${crypto.randomUUID()}`;
      const passwordHash =
        u.password_hash || (await hashSecret(String(u.pin ?? u.password ?? "4040")));
      const role = ["admin", "owner", "worker"].includes(u.role) ? u.role : "owner";
      await sql`
        INSERT INTO users (id, name, phone, email, password_hash, role)
        VALUES (${id}, ${u.name || "Farm User"}, ${u.phone || null}, ${u.email || null}, ${passwordHash}, ${role})
        ON CONFLICT DO NOTHING
      `;
      counts.users += 1;
    }
  }

  if (Array.isArray(raw.farms)) {
    for (const f of raw.farms) {
      const slug = f.slug || slugify(f.short_name || f.name);
      const id = f.id || slug;
      const ds = VALID_SOURCES.has(f.data_source) ? f.data_source : defaultSource;
      await sql`
        INSERT INTO farms (
          id, slug, name, short_name, region, palm_count, mode, salinity, language,
          worker_name, worker_phone, meter_id, admin_whatsapp, data_source
        )
        VALUES (
          ${id}, ${slug}, ${f.name || f.short_name || "Unnamed Farm"},
          ${f.short_name || f.name || "Unnamed Farm"},
          ${f.region || "Liwa, Al Dhafra"},
          ${Math.max(1, Math.round(Number(f.palm_count) || 200))},
          ${["drip", "bubbler", "flood"].includes(f.mode) ? f.mode : "drip"},
          ${["low", "medium", "high"].includes(f.salinity) ? f.salinity : "medium"},
          ${["ur", "hi", "ar", "en"].includes(f.language) ? f.language : "ar"},
          ${f.worker_name || "Farm Worker"},
          ${f.worker_phone || "+971 50 000 0000"},
          ${f.meter_id || `METER-${slug.slice(0, 6).toUpperCase()}`},
          ${f.admin_whatsapp || "+971 56 936 6806"},
          ${ds}
        )
        ON CONFLICT DO NOTHING
      `;
      counts.farms += 1;
    }
  }

  if (Array.isArray(raw.meter_readings)) {
    for (const m of raw.meter_readings) {
      const id = m.id || `ocr-${crypto.randomUUID()}`;
      const ds = VALID_SOURCES.has(m.data_source) ? m.data_source : defaultSource;
      await sql`
        INSERT INTO meter_readings (
          id, farm_id, meter_id, register_m3, pumped_litres, saved_litres, source, data_source, recorded_at
        )
        VALUES (
          ${id}, ${m.farm_id}, ${m.meter_id || "METER-01"},
          ${Number(m.register_m3) || 0},
          ${Math.max(0, Math.round(Number(m.pumped_litres) || 0))},
          ${Math.max(0, Math.round(Number(m.saved_litres) || 0))},
          ${m.source || "WhatsApp Photo"},
          ${ds},
          ${m.recorded_at || new Date().toISOString()}
        )
        ON CONFLICT DO NOTHING
      `;
      counts.meter_readings += 1;
    }
  }

  if (Array.isArray(raw.valve_sos_alerts)) {
    for (const s of raw.valve_sos_alerts) {
      const id = s.id || `sos-${crypto.randomUUID()}`;
      const ds = VALID_SOURCES.has(s.data_source) ? s.data_source : defaultSource;
      const status = ["open", "dispatched", "resolved"].includes(s.status)
        ? s.status
        : "open";
      await sql`
        INSERT INTO valve_sos_alerts (
          id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
        )
        VALUES (
          ${id}, ${s.farm_id}, ${s.zone || "Zone B Mainline"},
          ${s.issue || "Broken valve"},
          ${s.matched_supplier || "Al Dhafra Agri Hardware — Mezaira'a Souq"},
          ${status}, ${ds},
          ${s.created_at || new Date().toISOString()}
        )
        ON CONFLICT DO NOTHING
      `;
      counts.valve_sos_alerts += 1;
    }
  }

  if (Array.isArray(raw.whatsapp_messages)) {
    for (const w of raw.whatsapp_messages) {
      const id = w.id || `wa-${crypto.randomUUID()}`;
      const ds = VALID_SOURCES.has(w.data_source) ? w.data_source : defaultSource;
      const direction = w.direction === "outbound" ? "outbound" : "inbound";
      await sql`
        INSERT INTO whatsapp_messages (
          id, farm_id, direction, phone, intent, body, reply_text, data_source, created_at
        )
        VALUES (
          ${id}, ${w.farm_id || null}, ${direction},
          ${w.phone || "+971569366806"}, ${w.intent || "runtime"},
          ${w.body || ""}, ${w.reply_text || ""},
          ${ds}, ${w.created_at || new Date().toISOString()}
        )
        ON CONFLICT DO NOTHING
      `;
      counts.whatsapp_messages += 1;
    }
  }

  console.log(`  OK: Imported ${resolved}:`, counts);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !/^postgres(ql)?:\/\//.test(databaseUrl)) {
    console.error(
      'Error: DATABASE_URL is required (e.g. DATABASE_URL="postgres://user:pass@ep-xxx.neon.tech/neondb?sslmode=require" npm run db:setup)'
    );
    process.exit(1);
  }

  const args = parseArgs(process.argv.slice(2));
  const sql = neon(databaseUrl);

  await runSqlFile(sql, "db/schema.sql");
  if (!args.skipSeed) {
    await runSqlFile(sql, "db/seed.sql");
  }
  if (args.file) {
    await importJsonFile(sql, args.file);
  }

  console.log("Neon database setup complete.");
}

main().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
