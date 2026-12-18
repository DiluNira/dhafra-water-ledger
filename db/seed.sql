-- Dhafra Water Ledger — Idempotent Seed Data
-- Seeded Admin Account: admin@dhafra.ae / +971500000000 (synthetic placeholder; set ADMIN_WHATSAPP_NUMBER in production)

INSERT INTO users (id, name, phone, email, password_hash, role)
VALUES (
  'user-admin-dhafra',
  'Dhafra Admin',
  '+971500000000',
  'admin@dhafra.ae',
  'pbkdf2_sha256$100000$4468616672613230323653616c743031$6c84088220d7ba017c4631b57757c521675056b423010674f444b24d36a017dc',
  'admin'
)
ON CONFLICT DO NOTHING;

INSERT INTO farms (
  id, slug, name, short_name, region, palm_count, mode, salinity, language,
  worker_name, worker_phone, meter_id, admin_whatsapp, data_source
)
VALUES
  (
    'al-mazrouei', 'al-mazrouei',
    'Al Mazrouei Date Farm — Mezaira''a, Liwa', 'Al Mazrouei Farm',
    'Mezaira''a, Liwa Oasis', 313, 'drip', 'high', 'ur',
    'Demo Worker 1', '+971 50 000 0000', 'DEMO-METER-01', '+971 50 000 0000', 'simulated'
  ),
  (
    'al-mansoori', 'al-mansoori',
    'Al Mansoori Oasis Grove — Madinat Zayed', 'Al Mansoori Grove',
    'Madinat Zayed, Al Dhafra', 420, 'bubbler', 'medium', 'hi',
    'Demo Worker 2', '+971 50 000 0001', 'DEMO-METER-02', '+971 50 000 0000', 'simulated'
  ),
  (
    'tester-balcony-1', 'tester-balcony-1',
    'Household balcony garden - Tester 1 (14 pots) (Real User)', 'Balcony Garden — Tester 1',
    'UAE household balcony (not a farm; water salinity not measured)', 14, 'drip', 'low', 'en',
    'Household tester 1', '+971 50 000 0002', 'NO-METER-T1', '+971 50 000 0000', 'real'
  ),
  (
    'tester-balcony-2', 'tester-balcony-2',
    'Household balcony garden - Tester 2 (22 plants) (Real User)', 'Balcony Garden — Tester 2',
    'UAE household balcony (not a farm; water salinity not measured)', 22, 'flood', 'low', 'en',
    'Household tester 2', '+971 50 000 0003', 'NO-METER-T2', '+971 50 000 0000', 'real'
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
  data_source = EXCLUDED.data_source;

INSERT INTO meter_readings (
  id, farm_id, meter_id, register_m3, pumped_litres, saved_litres, source, data_source, recorded_at
)
VALUES
  ('ocr-init-1-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4864.0, 29716, 64184, 'WhatsApp Photo', 'simulated', '2026-12-11T07:15:00Z'),
  ('ocr-init-2-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4660.8, 29128, 64772, 'WhatsApp Photo', 'simulated', '2026-12-04T07:10:00Z'),
  ('ocr-init-3-al-mazrouei', 'al-mazrouei', 'DEMO-METER-01', 4450.4, 29422, 64478, 'WhatsApp Photo', 'simulated', '2026-11-27T07:05:00Z'),
  ('ocr-init-1-al-mansoori', 'al-mansoori', 'DEMO-METER-02', 6313.4, 30542, 95458, 'WhatsApp Photo', 'simulated', '2026-12-11T07:20:00Z')
ON CONFLICT DO NOTHING;
