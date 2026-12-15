-- Dhafra Water Ledger — Idempotent Seed Data
-- Default Admin Account: admin@dhafra.ae / +971569366806 | PIN: 4040
-- All preloaded demo farms and readings are tagged with data_source = 'simulated'.

INSERT INTO users (id, name, phone, email, password_hash, role)
VALUES (
  'user-admin-dhafra',
  'Dhafra Admin',
  '+971569366806',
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
ON CONFLICT DO NOTHING;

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
ON CONFLICT DO NOTHING;
