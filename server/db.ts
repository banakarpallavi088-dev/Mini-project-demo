import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.resolve(process.cwd(), 'waste_to_worth.db');

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'citizen',
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state TEXT DEFAULT 'Karnataka',
      district TEXT DEFAULT 'Bengaluru Urban',
      taluk TEXT DEFAULT '',
      village TEXT DEFAULT '',
      pincode TEXT DEFAULT '',
      address TEXT DEFAULT '',
      organization_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      license_number TEXT DEFAULT '',
      authorization_status TEXT DEFAULT 'Unverified',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      language TEXT NOT NULL DEFAULT 'en',
      interface_mode TEXT NOT NULL DEFAULT 'advanced',
      high_contrast INTEGER NOT NULL DEFAULT 0,
      low_bandwidth_mode INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      condition TEXT NOT NULL,
      price_inr REAL NOT NULL DEFAULT 0,
      is_free INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      village TEXT DEFAULT '',
      pincode TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Available',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_requests (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT DEFAULT '',
      proposed_quantity REAL NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Pending',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      source_type TEXT NOT NULL,
      source_id TEXT NOT NULL,
      seller_id TEXT NOT NULL REFERENCES users(id),
      buyer_id TEXT NOT NULL REFERENCES users(id),
      item_title TEXT NOT NULL,
      amount_inr REAL NOT NULL DEFAULT 0,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Completed',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agricultural_listings (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      material_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      price_per_unit_inr REAL NOT NULL,
      condition TEXT NOT NULL,
      moisture_percent REAL DEFAULT 12,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      taluk TEXT DEFAULT '',
      village TEXT DEFAULT '',
      pincode TEXT DEFAULT '',
      lat REAL,
      lng REAL,
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Available',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agricultural_orders (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES agricultural_listings(id) ON DELETE CASCADE,
      buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      total_price_inr REAL NOT NULL,
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pickup_bookings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      booking_type TEXT NOT NULL,
      waste_category TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      address TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      taluk TEXT DEFAULT '',
      village TEXT DEFAULT '',
      pincode TEXT DEFAULT '',
      lat REAL,
      lng REAL,
      preferred_date TEXT NOT NULL,
      preferred_time TEXT DEFAULT '09:00 - 12:00',
      contact_phone TEXT NOT NULL,
      collector_id TEXT REFERENCES users(id),
      vehicle_number TEXT DEFAULT '',
      actual_quantity REAL,
      proof_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collector_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      collector_type TEXT NOT NULL,
      vehicle_type TEXT DEFAULT 'Mini Truck',
      vehicle_number TEXT DEFAULT '',
      service_districts TEXT DEFAULT '',
      license_id TEXT DEFAULT '',
      is_authorized INTEGER NOT NULL DEFAULT 0,
      rating_avg REAL NOT NULL DEFAULT 4.8,
      completed_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS collection_records (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES pickup_bookings(id) ON DELETE CASCADE,
      collector_id TEXT NOT NULL REFERENCES users(id),
      collected_quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      notes TEXT DEFAULT '',
      proof_url TEXT DEFAULT '',
      completed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reuse_tutorials (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      waste_material TEXT NOT NULL,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      estimated_time TEXT NOT NULL,
      approx_cost_inr TEXT NOT NULL,
      tools_json TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      safety_instructions TEXT NOT NULL,
      env_benefits TEXT NOT NULL,
      possible_uses TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS completed_reuse_projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tutorial_id TEXT NOT NULL REFERENCES reuse_tutorials(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'saved',
      notes TEXT DEFAULT '',
      started_at TEXT NOT NULL,
      completed_at TEXT,
      UNIQUE(user_id, tutorial_id)
    );

    CREATE TABLE IF NOT EXISTS ai_identification_history (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      image_preview TEXT DEFAULT '',
      identified_object TEXT NOT NULL,
      likely_material TEXT NOT NULL,
      category TEXT NOT NULL,
      waste_type TEXT NOT NULL,
      confidence_score REAL NOT NULL,
      is_demo_ai INTEGER NOT NULL DEFAULT 0,
      segregation_instructions TEXT NOT NULL,
      reuse_possibilities TEXT NOT NULL,
      recycling_recommendations TEXT NOT NULL,
      safe_disposal TEXT NOT NULL,
      user_confirmed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS identification_feedback (
      id TEXT PRIMARY KEY,
      identification_id TEXT NOT NULL REFERENCES ai_identification_history(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      is_accurate INTEGER NOT NULL,
      corrected_category TEXT DEFAULT '',
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recycling_centres (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      address TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      city TEXT NOT NULL,
      pincode TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      accepted_waste_json TEXT NOT NULL,
      phone TEXT NOT NULL,
      opening_hours TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      target_label TEXT NOT NULL,
      target_value REAL NOT NULL,
      points_reward INTEGER NOT NULL,
      competition_scope TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenge_participation (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      org_name TEXT DEFAULT '',
      org_type TEXT DEFAULT 'Individual',
      progress_value REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'joined',
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(challenge_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS evidence_submissions (
      id TEXT PRIMARY KEY,
      participation_id TEXT NOT NULL REFERENCES challenge_participation(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      admin_verified_by TEXT REFERENCES users(id),
      verification_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      submitted_at TEXT NOT NULL,
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS rewards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      points INTEGER NOT NULL,
      badge_name TEXT DEFAULT '',
      source_type TEXT NOT NULL,
      source_id TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      awarded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS environmental_contributions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      weight_kg REAL NOT NULL DEFAULT 0,
      items_count INTEGER NOT NULL DEFAULT 0,
      source_type TEXT NOT NULL,
      source_id TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS healthcare_facilities (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      facility_name TEXT NOT NULL,
      facility_type TEXT NOT NULL,
      registration_number TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      address TEXT NOT NULL,
      responsible_officer TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      authorization_status TEXT NOT NULL DEFAULT 'Demo Authorized',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS biomedical_waste_records (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL REFERENCES healthcare_facilities(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      color_category TEXT NOT NULL,
      waste_description TEXT NOT NULL,
      quantity_kg REAL NOT NULL,
      generation_date TEXT NOT NULL,
      department TEXT NOT NULL,
      container_id TEXT NOT NULL,
      responsible_officer TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Recorded',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS biomedical_collection_records (
      id TEXT PRIMARY KEY,
      waste_record_id TEXT NOT NULL REFERENCES biomedical_waste_records(id) ON DELETE CASCADE,
      collector_id TEXT NOT NULL REFERENCES users(id),
      acknowledgement_no TEXT NOT NULL,
      collected_quantity_kg REAL NOT NULL,
      container_ids TEXT NOT NULL,
      transfer_vehicle TEXT NOT NULL,
      transfer_details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Collected',
      collected_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS treatment_records (
      id TEXT PRIMARY KEY,
      waste_record_id TEXT NOT NULL REFERENCES biomedical_waste_records(id) ON DELETE CASCADE,
      treatment_facility_id TEXT NOT NULL REFERENCES users(id),
      received_at TEXT NOT NULL,
      treatment_method TEXT NOT NULL,
      autoclaving_temp_c REAL DEFAULT 121,
      completion_notes TEXT DEFAULT '',
      completed_at TEXT,
      status TEXT NOT NULL DEFAULT 'Treated'
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_key TEXT NOT NULL,
      message TEXT NOT NULL,
      link_module TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      rating INTEGER,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      admin_response TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tutorial_ratings (
      id TEXT PRIMARY KEY,
      tutorial_id TEXT NOT NULL REFERENCES reuse_tutorials(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL,
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(tutorial_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS pickup_ratings (
      id TEXT PRIMARY KEY,
      booking_id TEXT UNIQUE NOT NULL REFERENCES pickup_bookings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      collector_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      rating INTEGER NOT NULL,
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_role TEXT DEFAULT '',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS translation_cache (
      cache_key TEXT PRIMARY KEY,
      target_lang TEXT NOT NULL,
      source_text TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const ensureColumn = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  ensureColumn('pickup_bookings', 'requester_name', "TEXT DEFAULT ''");
  ensureColumn('pickup_bookings', 'instructions', "TEXT DEFAULT ''");
  ensureColumn('healthcare_facilities', 'taluk', "TEXT DEFAULT ''");
  ensureColumn('healthcare_facilities', 'pincode', "TEXT DEFAULT ''");
  ensureColumn('healthcare_facilities', 'email', "TEXT DEFAULT ''");
  ensureColumn('healthcare_facilities', 'authorization_details', "TEXT DEFAULT ''");
  ensureColumn('biomedical_waste_records', 'unit', "TEXT DEFAULT 'kg'");
  ensureColumn('biomedical_waste_records', 'collection_date', "TEXT DEFAULT ''");
  ensureColumn('biomedical_waste_records', 'pickup_location', "TEXT DEFAULT ''");
  ensureColumn('biomedical_waste_records', 'special_instructions', "TEXT DEFAULT ''");
  ensureColumn('biomedical_waste_records', 'collector_id', 'TEXT');
  ensureColumn('biomedical_waste_records', 'vehicle_number', "TEXT DEFAULT ''");
}
