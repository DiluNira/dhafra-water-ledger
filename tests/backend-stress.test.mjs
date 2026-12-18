import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const jiti = createJiti(import.meta.url);

import crypto from "node:crypto";

const weatherMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/weather.ts")
);
const webhookMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/whatsapp/webhook.ts")
);
const irrigationMod = await jiti.import(
  path.join(REPO_ROOT, "src/lib/irrigation.ts")
);
const farmsMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/farms.ts")
);
const meterMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/meter-readings.ts")
);
const sosMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/sos.ts")
);
const initDbMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/admin/init-db.ts")
);
const loginMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/auth/login.ts")
);
const registerMod = await jiti.import(
  path.join(REPO_ROOT, "functions/api/auth/register.ts")
);
const middlewareMod = await jiti.import(
  path.join(REPO_ROOT, "functions/_middleware.ts")
);

const { onRequest: weatherOnRequest } = weatherMod;
const { onRequest: webhookOnRequest } = webhookMod;
const {
  calculateIrrigation,
  computeNextFlushDate,
  BASELINE_LITRES_PER_TREE,
} = irrigationMod;
const { onRequest: farmsOnRequest } = farmsMod;
const { onRequest: meterOnRequest } = meterMod;
const { onRequest: sosOnRequest } = sosMod;
const { onRequest: initDbOnRequest } = initDbMod;
const { onRequest: loginOnRequest } = loginMod;
const { onRequest: registerOnRequest } = registerMod;
const { onRequest: middlewareOnRequest } = middlewareMod;

const results = [];
let currentSuite = "";

async function test(name, fn) {
  const start = performance.now();
  try {
    await fn();
    const ms = performance.now() - start;
    results.push({ suite: currentSuite, name, pass: true, ms });
    console.log(`  PASS  [${ms.toFixed(1)}ms] ${name}`);
  } catch (err) {
    const ms = performance.now() - start;
    results.push({
      suite: currentSuite,
      name,
      pass: false,
      ms,
      error: err instanceof Error ? err.message : String(err),
    });
    console.error(`  FAIL  [${ms.toFixed(1)}ms] ${name}`);
    console.error(`        -> ${err instanceof Error ? err.message : String(err)}`);
  }
}

function suite(title) {
  currentSuite = title;
  console.log(`\n=== ${title} ===`);
}

// Helper: mock global fetch cleanly around tests
const ORIGINAL_FETCH = globalThis.fetch;

function withMockFetch(mockImpl, fn) {
  globalThis.fetch = mockImpl;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = ORIGINAL_FETCH;
    });
}

function makeMockOpenMeteoResponse(et0 = 3.5, tempMax = 27.5) {
  return new Response(
    JSON.stringify({
      daily: {
        time: ["2026-12-15", "2026-12-16", "2026-12-17"],
        et0_fao_evapotranspiration: [et0, et0 + 0.1, et0 - 0.1],
        temperature_2m_max: [tempMax, tempMax + 0.5, tempMax - 0.4],
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

const DEFAULT_ENV = {
  WHATSAPP_VERIFY_TOKEN: "dhafra_water_verify_2026",
  WHATSAPP_TOKEN: "your_meta_token_placeholder",
  WHATSAPP_PHONE_NUMBER_ID: "your_phone_number_id_placeholder",
};

function weatherReq(method, query = "") {
  return weatherOnRequest({
    request: new Request(`https://dhafra-water-ledger.pages.dev/api/weather${query}`, {
      method,
    }),
  });
}

function webhookReq(method, { query = "", body, headers = {}, env = DEFAULT_ENV } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = body;
  }
  return webhookOnRequest({
    request: new Request(
      `https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook${query}`,
      init
    ),
    env,
  });
}

// ============================================================================
// 1. HTTP METHOD & CORS FUZZING
// ============================================================================
suite("1. HTTP Method & CORS Fuzzing");

await test("OPTIONS /api/weather returns 204 with CORS headers", async () => {
  const res = await weatherReq("OPTIONS");
  assert.equal(res.status, 204);
  assert.equal(
    res.headers.get("Access-Control-Allow-Origin"),
    "https://dhafra-water-ledger.pages.dev"
  );
  assert.equal(res.headers.get("Vary"), "Origin");
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /GET/);
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /OPTIONS/);
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
});

await test("OPTIONS /api/whatsapp/webhook returns 204 with CORS headers", async () => {
  const res = await webhookReq("OPTIONS");
  assert.equal(res.status, 204);
  assert.equal(
    res.headers.get("Access-Control-Allow-Origin"),
    "https://dhafra-water-ledger.pages.dev"
  );
  assert.equal(res.headers.get("Vary"), "Origin");
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /POST/);
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /GET/);
  assert.match(res.headers.get("Access-Control-Allow-Methods") ?? "", /OPTIONS/);
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
});

for (const method of ["PUT", "DELETE", "PATCH", "POST"]) {
  await test(`${method} /api/weather returns 405 + Allow header`, async () => {
    const res = await weatherReq(method);
    assert.equal(res.status, 405);
    assert.ok(res.headers.get("Allow"), "Missing Allow header");
    assert.match(res.headers.get("Allow"), /GET/);
    assert.equal(
      res.headers.get("Access-Control-Allow-Origin"),
      "https://dhafra-water-ledger.pages.dev"
    );
    assert.equal(res.headers.get("Vary"), "Origin");
  });
}

for (const method of ["PUT", "DELETE", "PATCH"]) {
  await test(`${method} /api/whatsapp/webhook returns 405 + Allow header`, async () => {
    const res = await webhookReq(method);
    assert.equal(res.status, 405);
    assert.ok(res.headers.get("Allow"), "Missing Allow header");
    assert.match(res.headers.get("Allow"), /POST/);
    assert.match(res.headers.get("Allow"), /GET/);
    assert.equal(
      res.headers.get("Access-Control-Allow-Origin"),
      "https://dhafra-water-ledger.pages.dev"
    );
    assert.equal(res.headers.get("Vary"), "Origin");
  });
}

await test("GET /api/weather returns 200 with mocked live weather", async () => {
  await withMockFetch(
    async () => makeMockOpenMeteoResponse(3.5, 27.5),
    async () => {
      const res = await weatherReq("GET");
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.et0, 3.5);
      assert.equal(json.source, "live");
    }
  );
});

await test("GET /api/whatsapp/webhook?mode=logs returns 200 JSON", async () => {
  const res = await webhookReq("GET", { query: "?mode=logs" });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.ok(Array.isArray(json.recentEvents));
});

// ============================================================================
// 2. META WHATSAPP WEBHOOK VERIFICATION ATTACKS
// ============================================================================
suite("2. Meta WhatsApp Webhook Verification Attacks");

await test("Valid Meta webhook verification returns 200 plain-text challenge", async () => {
  const res = await webhookReq("GET", {
    query:
      "?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=1158201444",
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Content-Type") ?? "", /^text\/plain/i);
  assert.equal(await res.text(), "1158201444");
});

await test("Wrong verify_token returns 403", async () => {
  const res = await webhookReq("GET", {
    query: "?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=12345",
  });
  assert.equal(res.status, 403);
});

await test("Missing all query params returns 403 or 400", async () => {
  const res = await webhookReq("GET");
  assert.ok(res.status === 403 || res.status === 400, `Got ${res.status}`);
});

await test("Missing hub.challenge returns 403 or 400", async () => {
  const res = await webhookReq("GET", {
    query: "?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026",
  });
  assert.ok(res.status === 403 || res.status === 400, `Got ${res.status}`);
});

await test("Wrong hub.mode returns 403", async () => {
  const res = await webhookReq("GET", {
    query:
      "?hub.mode=unsubscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=999",
  });
  assert.equal(res.status, 403);
});

await test("XSS payload inside hub.challenge (<script>alert(1)</script>) is rejected with 400", async () => {
  const payload = encodeURIComponent("<script>alert(1)</script>");
  const res = await webhookReq("GET", {
    query: `?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=${payload}`,
  });
  assert.equal(res.status, 400);
  const text = await res.text();
  assert.ok(!text.includes("<script>"), "Raw <script> leaked in response");
});

await test("Oversized hub.challenge (>256 chars) is rejected with 400", async () => {
  const huge = "a".repeat(300);
  const res = await webhookReq("GET", {
    query: `?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=${huge}`,
  });
  assert.equal(res.status, 400);
});

// ============================================================================
// 3. MALFORMED & ADVERSARIAL POST PAYLOADS
// ============================================================================
suite("3. Malformed & Adversarial POST Payloads");

await withMockFetch(
  async () => makeMockOpenMeteoResponse(3.5, 27.5),
  async () => {
    for (const [label, raw] of [
      ["Invalid JSON ({broken)", "{broken"],
      ["Empty body", ""],
      ["JSON array []", "[]"],
      ['JSON primitive "hello"', '"hello"'],
      ["JSON null", "null"],
      ["JSON number 42", "42"],
    ]) {
      await test(`Rejects ${label} with 400`, async () => {
        const res = await webhookReq("POST", {
          body: raw,
          headers: { "Content-Type": "application/json" },
        });
        assert.equal(res.status, 400);
      });
    }

    await test("Rejects oversized payload (>70 KB) cleanly with 413 or 400", async () => {
      const huge = JSON.stringify({ text: "x".repeat(72 * 1024) });
      const res = await webhookReq("POST", {
        body: huge,
        headers: { "Content-Type": "application/json" },
      });
      assert.ok(
        res.status === 413 || res.status === 400,
        `Expected 413 or 400, got ${res.status}`
      );
    });

    await test("Rejects oversized multi-byte UTF-8 payload (>70 KB bytes, <64K chars) with 413 or 400", async () => {
      // Arabic characters are 2 bytes each in UTF-8; 40,000 chars = 80,000 bytes
      const hugeArabic = JSON.stringify({ text: "م".repeat(40000) });
      const byteLen = Buffer.byteLength(hugeArabic, "utf8");
      assert.ok(byteLen > 70 * 1024);
      const res = await webhookReq("POST", {
        body: hugeArabic,
        headers: { "Content-Type": "application/json" },
      });
      assert.ok(
        res.status === 413 || res.status === 400,
        `Expected 413 or 400 for ${byteLen}-byte UTF-8 payload, got ${res.status}`
      );
    });

    await test("Strips XSS/HTML/SQLi in farmName, from, incomingText, and Meta text.body", async () => {
      const xssPayload = {
        farmName: '<script>alert("xss")</script>Al Dhafra<img src=x onerror=alert(1)>',
        from: "<script>+971501234567</script>'; DROP TABLE farms;--",
        text: "<b>hello</b> <script>evil()</script> <svg/onload=alert(1)",
        language: "en",
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: "+971501234567<script>",
                      type: "text",
                      text: {
                        body: "<script>alert(1)</script><iframe src=evil> ' OR 1=1 --",
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };
      const res = await webhookReq("POST", {
        body: JSON.stringify(xssPayload),
        headers: { "Content-Type": "application/json" },
      });
      assert.equal(res.status, 200);
      const rawOut = await res.text();
      assert.ok(!/<script/i.test(rawOut), `Found <script in output: ${rawOut}`);
      assert.ok(!/<img/i.test(rawOut), `Found <img in output: ${rawOut}`);
      assert.ok(!/<iframe/i.test(rawOut), `Found <iframe in output: ${rawOut}`);
      assert.ok(!/<svg/i.test(rawOut), `Found <svg in output: ${rawOut}`);
      assert.ok(!/<[^>]+>/i.test(rawOut), `Found HTML tag in output: ${rawOut}`);

      // Also check logs endpoint doesn't store raw HTML/script
      const logsRes = await webhookReq("GET", { query: "?mode=logs" });
      const logsText = await logsRes.text();
      assert.ok(!/<script/i.test(logsText), "Raw <script leaked in webhook logs");
      assert.ok(!/<svg/i.test(logsText), "Raw <svg leaked in webhook logs");
      assert.ok(!/<iframe/i.test(logsText), "Raw <iframe leaked in webhook logs");
    });

    await test("Strips unclosed HTML tags like '<script src=evil' in farmName/text", async () => {
      const res = await webhookReq("POST", {
        body: JSON.stringify({
          farmName: "Liwa Farm <script src=evil",
          text: "status <img src=x onerror=alert(1)",
          language: "en",
        }),
        headers: { "Content-Type": "application/json" },
      });
      assert.equal(res.status, 200);
      const rawOut = await res.text();
      assert.ok(!/<script/i.test(rawOut), `Unclosed <script survived: ${rawOut}`);
      assert.ok(!/<img/i.test(rawOut), `Unclosed <img survived: ${rawOut}`);
    });

    for (const [label, payload] of [
      ["palmCount: -50", { palmCount: -50 }],
      ["palmCount: 0", { palmCount: 0 }],
      ["palmCount: 99999999", { palmCount: 99999999 }],
      ["palmCount: null (JSON NaN)", { palmCount: null }],
      ['palmCount: "NaN"', { palmCount: "NaN" }],
      ['mode: "HACK"', { mode: "HACK" }],
      ['salinity: "invalid"', { salinity: "invalid" }],
      ['language: "xx"', { language: "xx" }],
    ]) {
      await test(`Rejects invalid domain bound (${label}) with 400`, async () => {
        const res = await webhookReq("POST", {
          body: JSON.stringify(payload),
          headers: { "Content-Type": "application/json" },
        });
        assert.equal(res.status, 400);
      });
    }

    await test("Meta status-only webhook payload returns clean 200 ignored", async () => {
      const res = await webhookReq("POST", {
        body: JSON.stringify({
          object: "whatsapp_business_account",
          entry: [
            {
              changes: [
                {
                  value: {
                    statuses: [{ id: "wamid.123", status: "delivered" }],
                  },
                },
              ],
            },
          ],
        }),
        headers: { "Content-Type": "application/json" },
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.ok, true);
      assert.equal(json.ignored, true);
      assert.equal(json.reason, "status_update");
    });

    for (const [lang, expectedDir] of [
      ["ar", "rtl"],
      ["ur", "rtl"],
      ["hi", "ltr"],
      ["en", "ltr"],
    ]) {
      await test(`Full Meta WhatsApp message payload in language=${lang} returns 200 (${expectedDir})`, async () => {
        const res = await webhookReq("POST", {
          body: JSON.stringify({
            object: "whatsapp_business_account",
            language: lang,
            palmCount: 313,
            mode: "drip",
            salinity: "medium",
            entry: [
              {
                changes: [
                  {
                    value: {
                      messages: [
                        {
                          from: "971504821930",
                          type: "text",
                          text: { body: "morning schedule please" },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          }),
          headers: { "Content-Type": "application/json" },
        });
        assert.equal(res.status, 200);
        const json = await res.json();
        assert.equal(json.ok, true);
        assert.equal(json.intent, "runtime");
        assert.equal(json.dir, expectedDir);
        assert.ok(json.replyText.length > 40);
      });
    }

    for (const trigger of ["valve", "broken", "كسر", "sos"]) {
      await test(`Broken-valve SOS trigger ("${trigger}") activates SOS intent & Liwa spare match`, async () => {
        const res = await webhookReq("POST", {
          body: JSON.stringify({
            object: "whatsapp_business_account",
            entry: [
              {
                changes: [
                  {
                    value: {
                      messages: [
                        {
                          from: "971504821930",
                          type: "text",
                          text: { body: `Zone B ${trigger} urgent` },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          }),
          headers: { "Content-Type": "application/json" },
        });
        assert.equal(res.status, 200);
        const json = await res.json();
        assert.equal(json.ok, true);
        assert.equal(json.intent, "sos");
        assert.match(json.replyText, /SOS alert logged/i);
      });
    }
  }
);

// ============================================================================
// 4. WEATHER ENDPOINT ATTACKS (/api/weather)
// ============================================================================
suite("4. Weather Endpoint Attacks (/api/weather)");

await withMockFetch(
  async () => makeMockOpenMeteoResponse(3.5, 27.5),
  async () => {
    for (const query of [
      "?lat=999&lon=53.78",
      "?lat=23.13&lon=-999",
      "?lat=abc&lon=53.78",
      "?lat=NaN&lon=53.78",
      "?lat=Infinity&lon=53.78",
      "?lat=23.13",
      "?lon=53.78",
      "?lat=&lon=",
    ]) {
      await test(`Rejects invalid coordinates (${query}) with 400`, async () => {
        const res = await weatherReq("GET", query);
        assert.equal(res.status, 400);
        const json = await res.json();
        assert.equal(json.ok, false);
      });
    }

    await test("Missing lat/lon defaults cleanly to Liwa (200)", async () => {
      const res = await weatherReq("GET");
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.match(json.locationLabel, /Liwa/i);
      assert.equal(json.et0, 3.5);
    });

    await test("Valid lat/lon query params return 200", async () => {
      const res = await weatherReq("GET", "?lat=23.13&lon=53.78");
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.et0, 3.5);
    });
  }
);

await test("Upstream 503 failure falls back cleanly to ET0=3.5 without crashing", async () => {
  await withMockFetch(
    async () => new Response("Service Unavailable", { status: 503 }),
    async () => {
      const res = await weatherReq("GET");
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.source, "fallback");
      assert.equal(json.et0, 3.5);
    }
  );
});

await test("Upstream network timeout/rejection falls back cleanly to ET0=3.5", async () => {
  await withMockFetch(
    async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    },
    async () => {
      const res = await weatherReq("GET");
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.source, "fallback");
      assert.equal(json.et0, 3.5);
    }
  );
});

// ============================================================================
// 5. CONCURRENCY BURST TEST (100 SIMULTANEOUS POST REQUESTS)
// ============================================================================
suite("5. Concurrency Burst Test (100 Simultaneous POSTs)");

let burstMetrics = null;

await test("100 concurrent mixed POST requests resolve deterministically with zero rejections", async () => {
  await withMockFetch(
    async () => makeMockOpenMeteoResponse(3.5, 27.5),
    async () => {
      const payloads = [];
      for (let i = 0; i < 100; i += 1) {
        const bucket = i % 5;
        if (bucket === 0) {
          payloads.push({
            expectedStatus: 200,
            body: JSON.stringify({
              farmName: `Burst Farm ${i}`,
              palmCount: 313,
              mode: "drip",
              salinity: "medium",
              language: ["ar", "ur", "hi", "en"][i % 4],
            }),
          });
        } else if (bucket === 1) {
          payloads.push({
            expectedStatus: 200,
            body: JSON.stringify({
              object: "whatsapp_business_account",
              entry: [
                {
                  changes: [
                    {
                      value: {
                        messages: [
                          {
                            from: `97150000${String(i).padStart(4, "0")}`,
                            type: "text",
                            text: { body: "broken valve SOS" },
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
            }),
          });
        } else if (bucket === 2) {
          payloads.push({
            expectedStatus: 200,
            body: JSON.stringify({
              object: "whatsapp_business_account",
              entry: [
                {
                  changes: [
                    {
                      value: {
                        statuses: [{ id: `wamid.${i}`, status: "read" }],
                      },
                    },
                  ],
                },
              ],
            }),
          });
        } else if (bucket === 3) {
          payloads.push({
            expectedStatus: 400,
            body: "{broken_json_" + i,
          });
        } else {
          payloads.push({
            expectedStatus: 400,
            body: JSON.stringify({ palmCount: -50, mode: "HACK" }),
          });
        }
      }

      const wallStart = performance.now();
      const latencies = [];
      const outcomes = await Promise.all(
        payloads.map(async (p) => {
          const t0 = performance.now();
          const res = await webhookReq("POST", {
            body: p.body,
            headers: { "Content-Type": "application/json" },
          });
          const dt = performance.now() - t0;
          latencies.push(dt);
          return { actual: res.status, expected: p.expectedStatus };
        })
      );
      const wallMs = performance.now() - wallStart;

      for (let i = 0; i < outcomes.length; i += 1) {
        assert.equal(
          outcomes[i].actual,
          outcomes[i].expected,
          `Request #${i}: expected ${outcomes[i].expected}, got ${outcomes[i].actual}`
        );
      }

      latencies.sort((a, b) => a - b);
      const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      const p95 = latencies[Math.floor(latencies.length * 0.95)];
      burstMetrics = {
        count: 100,
        wallMs: Number(wallMs.toFixed(2)),
        minMs: Number(latencies[0].toFixed(2)),
        avgMs: Number(avg.toFixed(2)),
        p95Ms: Number(p95.toFixed(2)),
        maxMs: Number(latencies[latencies.length - 1].toFixed(2)),
      };

      // Ring buffer cap check
      const logsRes = await webhookReq("GET", { query: "?mode=logs" });
      const logsJson = await logsRes.json();
      assert.ok(
        logsJson.recentEvents.length <= 50,
        `Ring buffer exceeded 50: ${logsJson.recentEvents.length}`
      );
      console.log(
        `        -> Burst metrics: wall=${burstMetrics.wallMs}ms | min=${burstMetrics.minMs}ms | avg=${burstMetrics.avgMs}ms | p95=${burstMetrics.p95Ms}ms | max=${burstMetrics.maxMs}ms`
      );
    }
  );
});

// ============================================================================
// 6. HYDROLOGICAL FORMULA VERIFICATION (src/lib/irrigation.ts)
// ============================================================================
suite("6. Hydrological Formula Verification (src/lib/irrigation.ts)");

await test("Liwa December baseline (ET0=3.5, drip, medium, 313 palms) produces realistic values", async () => {
  const r = calculateIrrigation({
    et0: 3.5,
    palmCount: 313,
    mode: "drip",
    salinity: "medium",
  });
  assert.equal(BASELINE_LITRES_PER_TREE, 300);
  // netEtc = 3.5 * 0.85 * 14 = 41.65 -> 41.6
  assert.equal(r.netEtcPerTree, 41.6);
  // Corrected FAO-56 leaching: rawGross = (41.65 / (1 - 0.30)) / 0.85 = 70.0 -> 70
  assert.equal(r.grossLitresPerTree, 70);
  // runtime = round((70 / 100) * 60) = 42 min
  assert.equal(r.runtimeMinutes, 42);
  assert.equal(r.totalDailyLitres, 70 * 313);
  assert.equal(r.baselineDailyLitres, 300 * 313);
  assert.equal(r.dailySavedLitres, (300 - 70) * 313);
  assert.equal(r.savingsPct, 77);
  assert.equal(r.peakSummerDeficitWarning, false);
});

await test("Extreme inputs never yield NaN, Infinity, or negative outputs", async () => {
  const extremeCases = [
    { et0: 0, palmCount: 0, mode: "drip", salinity: "low" },
    { et0: -10, palmCount: -50, mode: "bubbler", salinity: "medium" },
    { et0: Number.NaN, palmCount: Number.NaN, mode: "flood", salinity: "high" },
    { et0: Number.POSITIVE_INFINITY, palmCount: Number.POSITIVE_INFINITY, mode: "drip", salinity: "high" },
    { et0: Number.NEGATIVE_INFINITY, palmCount: Number.NEGATIVE_INFINITY, mode: "drip", salinity: "low" },
    { et0: 500, palmCount: 99999999, mode: "flood", salinity: "high" },
    { et0: 3.5, palmCount: 313, mode: "HACK", salinity: "INVALID" },
  ];

  for (const input of extremeCases) {
    const r = calculateIrrigation(input);
    for (const key of [
      "netEtcPerTree",
      "grossLitresPerTree",
      "runtimeMinutes",
      "totalDailyLitres",
      "baselineDailyLitres",
      "dailySavedLitres",
      "savingsPct",
    ]) {
      const val = r[key];
      assert.ok(
        typeof val === "number" && Number.isFinite(val) && val >= 0,
        `Invalid ${key}=${val} for input ${JSON.stringify(input)}`
      );
    }
  }
});

// ============================================================================
// 7. STATIC EXPORT INTEGRITY CHECK (out/)
// ============================================================================
suite("7. Static Export Integrity Check (out/)");

const REQUIRED_HTML = [
  "out/index.html",
  "out/ledger.html",
  "out/whatsapp.html",
  "out/farms.html",
];
const REQUIRED_LOGOS = [
  "out/logos/dhafra-water-ledger-logo-light.png",
  "out/logos/dhafra-water-ledger-logo-dark.png",
];

for (const rel of [...REQUIRED_HTML, ...REQUIRED_LOGOS]) {
  await test(`${rel} exists and is non-empty`, async () => {
    const full = path.join(REPO_ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing file: ${rel}`);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 0, `Empty file: ${rel}`);
  });
}

for (const rel of REQUIRED_HTML) {
  await test(`${rel} references logo paths cleanly and has no Reload/Replay Animation button text`, async () => {
    const html = fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
    assert.ok(
      html.includes("/logos/dhafra-water-ledger-logo-light.png") ||
        html.includes("/logos/dhafra-water-ledger-logo-dark.png"),
      `${rel} missing logo reference`
    );
    assert.ok(
      !/Replay Animation/i.test(html),
      `${rel} contains forbidden "Replay Animation" text`
    );
    assert.ok(
      !/>\s*Reload\s*</i.test(html),
      `${rel} contains forbidden manual "Reload" button text`
    );
  });
}

// ============================================================================
// 8. MILESTONE 4 SECURITY, AGRONOMY, WEATHER & HYGIENE VERIFICATION
// ============================================================================
suite("8. Milestone 4 Security, Agronomy, Weather & Hygiene Verification");

const NEON_ENV_NO_SECRET = {
  DATABASE_URL: "postgres://user:pass@ep-demo.neon.tech/neondb?sslmode=require",
};
const NEON_ENV_SHORT_SECRET = {
  DATABASE_URL: "postgres://user:pass@ep-demo.neon.tech/neondb?sslmode=require",
  AUTH_SECRET: "too_short_secret",
};
const NEON_ENV_VALID_SECRET = {
  DATABASE_URL: "postgres://user:pass@ep-demo.neon.tech/neondb?sslmode=require",
  AUTH_SECRET: "a_very_strong_random_secret_with_more_than_32_characters_2026",
};

await test("Unauthenticated POST /api/farms returns 401", async () => {
  const res = await farmsOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/farms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Unauthorized Farm", palmCount: 100 }),
    }),
    env: {},
  });
  assert.equal(res.status, 401);
});

await test("Unauthenticated POST /api/meter-readings returns 401", async () => {
  const res = await meterOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/meter-readings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ farmId: "al-mazrouei", readingM3: 100 }),
    }),
    env: {},
  });
  assert.equal(res.status, 401);
});

await test("Unauthenticated POST /api/sos returns 401", async () => {
  const res = await sosOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/sos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ farmId: "al-mazrouei", message: "valve leak" }),
    }),
    env: {},
  });
  assert.equal(res.status, 401);
});

await test("Unauthenticated PATCH /api/sos returns 401", async () => {
  const res = await sosOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/sos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "sos-1", status: "resolved" }),
    }),
    env: {},
  });
  assert.equal(res.status, 401);
});

await test("Unauthenticated POST /api/admin/init-db (even with pin '4040' in neon_live) returns 401/403", async () => {
  const res = await initDbOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/admin/init-db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: "4040" }),
    }),
    env: NEON_ENV_VALID_SECRET,
  });
  assert.ok(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
  const json = await res.json();
  assert.ok(!JSON.stringify(json).includes("4040"), "Error response leaked 4040");
});

await test("Missing AUTH_SECRET when DATABASE_URL is set returns 500 on login & register", async () => {
  const loginRes = await loginOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@dhafra.ae", password: "Password123!" }),
    }),
    env: NEON_ENV_NO_SECRET,
  });
  assert.equal(loginRes.status, 500);
  const loginJson = await loginRes.json();
  assert.equal(loginJson.ok, false);
  assert.match(loginJson.error, /auth secret is not configured/i);

  const regRes = await registerOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "farmer@dhafra.ae",
        password: "Password123!",
        fullName: "Test Farmer",
      }),
    }),
    env: NEON_ENV_SHORT_SECRET,
  });
  assert.equal(regRes.status, 500);
  const regJson = await regRes.json();
  assert.equal(regJson.ok, false);
  assert.match(regJson.error, /auth secret is not configured/i);
});

await test("GET /api/weather?lat=24.45&lon=54.37 forwards latitude=24.45&longitude=54.37 to Open-Meteo", async () => {
  let capturedUrl = "";
  await withMockFetch(
    async (url) => {
      capturedUrl = String(url);
      return makeMockOpenMeteoResponse(4.2, 31.0);
    },
    async () => {
      const res = await weatherReq("GET", "?lat=24.45&lon=54.37");
      assert.equal(res.status, 200);
      assert.match(capturedUrl, /latitude=24\.45/, `Unexpected Open-Meteo URL: ${capturedUrl}`);
      assert.match(capturedUrl, /longitude=54\.37/, `Unexpected Open-Meteo URL: ${capturedUrl}`);
      assert.ok(!capturedUrl.includes("23.1333"), "Still using hardcoded Liwa latitude");
      const json = await res.json();
      assert.equal(json.latitude, 24.45);
      assert.equal(json.longitude, 54.37);
    }
  );
});

await test("POST /api/whatsapp/webhook enforces X-Hub-Signature-256 when WHATSAPP_APP_SECRET is set", async () => {
  const secret = "meta_app_secret_test_key_2026";
  const payload = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [{ id: "wamid.test", status: "delivered" }],
            },
          },
        ],
      },
    ],
  });

  // Missing signature -> 401
  const missingRes = await webhookReq("POST", {
    body: payload,
    headers: { "Content-Type": "application/json" },
    env: { ...DEFAULT_ENV, WHATSAPP_APP_SECRET: secret },
  });
  assert.equal(missingRes.status, 401);

  // Invalid signature -> 401
  const badRes = await webhookReq("POST", {
    body: payload,
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": "sha256=" + "0".repeat(64),
    },
    env: { ...DEFAULT_ENV, WHATSAPP_APP_SECRET: secret },
  });
  assert.equal(badRes.status, 401);

  // Valid HMAC-SHA256 signature -> 200
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const goodRes = await webhookReq("POST", {
    body: payload,
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": `sha256=${sig}`,
    },
    env: { ...DEFAULT_ENV, WHATSAPP_APP_SECRET: secret },
  });
  assert.equal(goodRes.status, 200);
});

await test("GET /api/whatsapp/webhook fails closed (500) when live WHATSAPP_TOKEN is set without WHATSAPP_VERIFY_TOKEN", async () => {
  const res = await webhookReq("GET", {
    query: "?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=12345",
    env: { WHATSAPP_TOKEN: "EAA_LIVE_PRODUCTION_TOKEN_1234567890" },
  });
  assert.equal(res.status, 500);
});

await test("Middleware rejects arbitrary *.pages.dev Origin on POST with 403", async () => {
  const res = await middlewareOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/farms", {
      method: "POST",
      headers: {
        Origin: "https://evil-attacker.pages.dev",
        "Content-Type": "application/json",
      },
      body: "{}",
    }),
    next: async () => new Response("ok", { status: 200 }),
  });
  assert.equal(res.status, 403);
});

await test("Unauthenticated GET /api/farms and /api/whatsapp/webhook?mode=logs mask phone numbers", async () => {
  const farmsRes = await farmsOnRequest({
    request: new Request("https://dhafra-water-ledger.pages.dev/api/farms", {
      method: "GET",
    }),
    env: {},
  });
  assert.equal(farmsRes.status, 200);
  const farmsJson = await farmsRes.json();
  assert.ok(farmsJson.farms.length > 0);
  for (const f of farmsJson.farms) {
    if (f.worker_phone) {
      assert.ok(f.worker_phone.includes("••"), `Unmasked worker_phone: ${f.worker_phone}`);
    }
    if (f.admin_whatsapp) {
      assert.ok(f.admin_whatsapp.includes("••"), `Unmasked admin_whatsapp: ${f.admin_whatsapp}`);
    }
  }

  const logsRes = await webhookReq("GET", { query: "?mode=logs" });
  const logsJson = await logsRes.json();
  assert.ok(
    String(logsJson.adminWhatsApp).includes("••"),
    `Unmasked adminWhatsApp: ${logsJson.adminWhatsApp}`
  );
});

await test("irrigation.ts uses FAO-56 1/(1-LF) (40% LF => 1.667x), removes 295 cap, and flags peakSummerDeficitWarning", async () => {
  // Verify 1 / (1 - LF) at 40% LF:
  // ET0 = 6.0, winter Kc = 0.85, canopy = 14 -> netEtc = 71.4
  // With LF = 0.40, drip efficiency = 0.85 -> 71.4 / 0.60 / 0.85 = 140.0
  // (Old wrong formula would give 71.4 * 1.40 / 0.85 = 117.6 -> 118)
  const highLf = calculateIrrigation({
    et0: 6.0,
    palmCount: 100,
    mode: "drip",
    salinity: "high",
    season: "winter",
  });
  assert.equal(highLf.grossLitresPerTree, 140);
  const effectiveLeachingMultiplier = (highLf.grossLitresPerTree * 0.85) / highLf.netEtcPerTree;
  assert.ok(
    Math.abs(effectiveLeachingMultiplier - 1 / (1 - 0.4)) < 0.01,
    `Expected ~1.667x leaching multiplier, got ${effectiveLeachingMultiplier}`
  );

  // High summer ET0 = 11 must exceed 300 L (NO 295 cap) and set peakSummerDeficitWarning = true
  const peakSummer = calculateIrrigation({
    et0: 11,
    palmCount: 313,
    mode: "flood",
    salinity: "high",
    season: "summer",
  });
  assert.ok(
    peakSummer.grossLitresPerTree > 300,
    `Expected > 300 L/tree without 295 cap, got ${peakSummer.grossLitresPerTree}`
  );
  assert.equal(peakSummer.peakSummerDeficitWarning, true);
  assert.equal(peakSummer.dailySavedLitres, 0);

  // Dynamic future flush dates (never hardcoded Dec 15 / Dec 18 / Dec 24)
  const flushDate = computeNextFlushDate(7, new Date("2026-06-01T00:00:00Z"));
  assert.equal(flushDate, "Mon, Jun 8");
  const liveFlush = highLf.nextFlushDate;
  assert.match(liveFlush, /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/);
  assert.notEqual(liveFlush, "Tue, Dec 15");
  assert.notEqual(liveFlush, "Fri, Dec 18");
  assert.notEqual(liveFlush, "Thu, Dec 24");
});

await test("Zero occurrences of 971569366806 or 4040 in src/ or functions/", async () => {
  const dirs = [path.join(REPO_ROOT, "src"), path.join(REPO_ROOT, "functions")];
  const violations = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx|js|mjs|json|css)$/.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        if (text.includes("971569366806")) {
          violations.push(`${path.relative(REPO_ROOT, full)}: contains 971569366806`);
        }
        if (/4040/.test(text)) {
          violations.push(`${path.relative(REPO_ROOT, full)}: contains 4040`);
        }
      }
    }
  }
  dirs.forEach(walk);
  assert.deepEqual(violations, [], `Found forbidden literals: ${violations.join("; ")}`);
});

await test("All public/logos/*.png files are < 50 KB", async () => {
  const logosDir = path.join(REPO_ROOT, "public/logos");
  const pngs = fs.readdirSync(logosDir).filter((f) => f.endsWith(".png"));
  assert.ok(pngs.length > 0, "No PNG files found in public/logos");
  for (const file of pngs) {
    const stat = fs.statSync(path.join(logosDir, file));
    assert.ok(
      stat.size < 50 * 1024,
      `${file} is ${stat.size} bytes (exceeds 50 KB)`
    );
  }
});

// ============================================================================
// SUMMARY
// ============================================================================
const passed = results.filter((r) => r.pass).length;
const failed = results.filter((r) => !r.pass).length;
console.log(`\n========================================`);
console.log(`TOTAL: ${results.length} | PASS: ${passed} | FAIL: ${failed}`);
console.log(`========================================`);
if (failed > 0) {
  process.exitCode = 1;
}
