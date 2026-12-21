-- Agency (single-tenant per installation; multi-tenant ready via agency_id)
CREATE TABLE IF NOT EXISTS agencies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Lumen Stays',
  slug TEXT NOT NULL DEFAULT 'lumen-stays',
  description TEXT,
  currency TEXT NOT NULL DEFAULT 'EUR',
  brand_color TEXT NOT NULL DEFAULT '#0ea5e9',
  logo_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Staff accounts (owner / agent roles)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'agent')) DEFAULT 'agent',
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Properties / listings
CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  location TEXT NOT NULL,
  address TEXT,
  city TEXT,
  country TEXT,
  latitude REAL,
  longitude REAL,
  price_per_night INTEGER NOT NULL DEFAULT 0, -- in cents
  currency TEXT DEFAULT 'EUR',
  max_guests INTEGER NOT NULL DEFAULT 2,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  bathrooms INTEGER NOT NULL DEFAULT 1,
  sq_meters INTEGER,
  amenities TEXT DEFAULT '[]', -- JSON array
  policies TEXT DEFAULT '{}', -- JSON object
  cover_image TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_properties_agency ON properties(agency_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_properties_slug ON properties(slug);

-- 360 tour scenes
CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL, -- equirectangular panorama
  thumbnail_url TEXT,
  yaw REAL NOT NULL DEFAULT 0,
  pitch REAL NOT NULL DEFAULT 0,
  hfov REAL NOT NULL DEFAULT 100,
  pitch_min REAL NOT NULL DEFAULT -90,
  pitch_max REAL NOT NULL DEFAULT 90,
  min_yaw REAL,
  max_yaw REAL,
  order_index INTEGER NOT NULL DEFAULT 0,
  is_cover INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_scenes_property ON scenes(property_id);

-- Scene hotspots (scene links + info cards)
CREATE TABLE IF NOT EXISTS hotspots (
  id TEXT PRIMARY KEY,
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('scene', 'info')) DEFAULT 'info',
  yaw REAL NOT NULL DEFAULT 0,
  pitch REAL NOT NULL DEFAULT 0,
  -- scene-link target
  target_scene_id TEXT REFERENCES scenes(id),
  -- info-card content
  title TEXT,
  content TEXT,
  image_url TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_hotspots_scene ON hotspots(scene_id);

-- Property photos (gallery)
CREATE TABLE IF NOT EXISTS property_images (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  is_cover INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_images_property ON property_images(property_id);

-- Pricing rules (seasonal + weekend)
CREATE TABLE IF NOT EXISTS pricing_rules (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('seasonal', 'weekend')) DEFAULT 'seasonal',
  start_date TEXT, -- YYYY-MM-DD
  end_date TEXT,   -- YYYY-MM-DD
  weekdays TEXT DEFAULT '[]', -- JSON array of weekday indices 0-6 for weekend rules
  price_multiplier REAL NOT NULL DEFAULT 1.0,
  min_nights INTEGER NOT NULL DEFAULT 1,
  cleaning_fee INTEGER NOT NULL DEFAULT 0, -- cents
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pricing_property ON pricing_rules(property_id);

-- Blocked / blackout dates
CREATE TABLE IF NOT EXISTS blackouts (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL, -- YYYY-MM-DD
  end_date TEXT NOT NULL,   -- YYYY-MM-DD
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_blackouts_property ON blackouts(property_id);

-- Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_phone TEXT,
  check_in TEXT NOT NULL, -- YYYY-MM-DD
  check_out TEXT NOT NULL, -- YYYY-MM-DD
  guests INTEGER NOT NULL DEFAULT 1,
  nights INTEGER NOT NULL DEFAULT 0,
  base_price INTEGER NOT NULL DEFAULT 0, -- cents
  cleaning_fee INTEGER NOT NULL DEFAULT 0, -- cents
  total_price INTEGER NOT NULL DEFAULT 0, -- cents
  currency TEXT DEFAULT 'EUR',
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')) DEFAULT 'pending',
  source TEXT NOT NULL CHECK (source IN ('guest', 'staff')) DEFAULT 'guest',
  staff_user_id TEXT REFERENCES users(id),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_property ON bookings(property_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(check_in, check_out);

-- Activity log
CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY,
  agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  subject TEXT NOT NULL,
  subject_id TEXT,
  meta TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activity_agency ON activity_log(agency_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at);

-- Guest message templates
CREATE TABLE IF NOT EXISTS message_templates (
  id TEXT PRIMARY KEY,
  agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_templates_agency ON message_templates(agency_id);
