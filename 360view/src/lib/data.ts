import { getDb, normalizeRow, normalizeRows, hashPassword } from "./db";
export { quotePrice, isDateAvailable } from "./pricing";
import type {
  Agency, User, Property, Scene, Hotspot, PropertyImage,
  PricingRule, Blackout, Booking, ActivityLog, MessageTemplate,
} from "./types";

/* ---------------- Agency ---------------- */

export function getAgency(id: string): Agency | null {
  const row = getDb().prepare("SELECT * FROM agencies WHERE id = ?").get(id);
  return row ? normalizeRow<Agency>(row) : null;
}

export function updateAgency(id: string, input: Partial<Agency>): Agency {
  const fields: string[] = [];
  const params: unknown[] = [];
  const set = (key: string, value: unknown) => { fields.push(`${key} = ?`); params.push(value); };
  if (input.name !== undefined) set("name", input.name);
  if (input.slug !== undefined) set("slug", input.slug);
  if (input.description !== undefined) set("description", input.description);
  if (input.currency !== undefined) set("currency", input.currency);
  if (input.brand_color !== undefined) set("brand_color", input.brand_color);
  if (input.logo_url !== undefined) set("logo_url", input.logo_url);
  if (fields.length === 0) return getAgency(id)!;
  params.push(id);
  getDb().prepare(`UPDATE agencies SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  const a = getAgency(id);
  if (!a) throw new Error("Agency not found");
  return a;
}

export function getAgencyBySlug(slug: string): Agency | null {
  const row = getDb().prepare("SELECT * FROM agencies WHERE slug = ?").get(slug);
  return row ? normalizeRow<Agency>(row) : null;
}

/* ---------------- Users ---------------- */

export function getUserById(id: string): User | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id);
  return row ? normalizeRow<User>(row) : null;
}

export function getUserByEmail(email: string): User | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email);
  return row ? normalizeRow<User>(row) : null;
}

export function createUser(input: {
  agency_id: string; email: string; password: string; role: "owner" | "agent"; name?: string;
}): User {
  const id = `user_${Date.now()}`;
  const password_hash = hashPassword(input.password);
  getDb()
    .prepare(
      "INSERT INTO users (id, agency_id, email, password_hash, role, name) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(id, input.agency_id, input.email, password_hash, input.role, input.name ?? null);
  const user = getUserById(id);
  if (!user) throw new Error("Failed to create user");
  return user;
}

/* ---------------- Properties ---------------- */

export function listProperties(agencyId?: string): Property[] {
  const db = getDb();
  let sql = "SELECT * FROM properties";
  const params: unknown[] = [];
  if (agencyId) {
    sql += " WHERE agency_id = ?";
    params.push(agencyId);
  }
  sql += " ORDER BY created_at DESC";
  return normalizeRows<Property>(db.prepare(sql).all(params));
}

export function getProperty(id: string): Property | null {
  const row = getDb().prepare("SELECT * FROM properties WHERE id = ?").get(id);
  return row ? normalizeRow<Property>(row) : null;
}

export function getPropertyBySlug(slug: string): Property | null {
  const row = getDb().prepare("SELECT * FROM properties WHERE slug = ?").get(slug);
  return row ? normalizeRow<Property>(row) : null;
}

export function createProperty(input: Omit<Property, "id" | "created_at" | "updated_at">): Property {
  const id = `prop_${Date.now()}`;
  const now = new Date().toISOString();
  const db = getDb();
  db.prepare(
    `INSERT INTO properties (id, agency_id, title, slug, description, location, address, city, country,
      latitude, longitude, price_per_night, currency, max_guests, bedrooms, bathrooms, sq_meters,
      amenities, policies, cover_image, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id, input.agency_id, input.title, input.slug, input.description ?? null, input.location,
    input.address ?? null, input.city ?? null, input.country ?? null,
    input.latitude ?? null, input.longitude ?? null, input.price_per_night, input.currency,
    input.max_guests, input.bedrooms, input.bathrooms, input.sq_meters ?? null,
    JSON.stringify(input.amenities), JSON.stringify(input.policies),
    input.cover_image ?? null, input.is_published ? 1 : 0, now, now
  );
  const p = getProperty(id);
  if (!p) throw new Error("Failed to create property");
  return p;
}

export function updateProperty(id: string, input: Partial<Property>): Property {
  const now = new Date().toISOString();
  const fields: string[] = [];
  const params: unknown[] = [];
  const set = (key: string, value: unknown) => { fields.push(`${key} = ?`); params.push(value); };
  if (input.title !== undefined) set("title", input.title);
  if (input.slug !== undefined) set("slug", input.slug);
  if (input.description !== undefined) set("description", input.description);
  if (input.location !== undefined) set("location", input.location);
  if (input.address !== undefined) set("address", input.address);
  if (input.city !== undefined) set("city", input.city);
  if (input.country !== undefined) set("country", input.country);
  if (input.latitude !== undefined) set("latitude", input.latitude);
  if (input.longitude !== undefined) set("longitude", input.longitude);
  if (input.price_per_night !== undefined) set("price_per_night", input.price_per_night);
  if (input.currency !== undefined) set("currency", input.currency);
  if (input.max_guests !== undefined) set("max_guests", input.max_guests);
  if (input.bedrooms !== undefined) set("bedrooms", input.bedrooms);
  if (input.bathrooms !== undefined) set("bathrooms", input.bathrooms);
  if (input.sq_meters !== undefined) set("sq_meters", input.sq_meters);
  if (input.amenities !== undefined) set("amenities", JSON.stringify(input.amenities));
  if (input.policies !== undefined) set("policies", JSON.stringify(input.policies));
  if (input.cover_image !== undefined) set("cover_image", input.cover_image);
  if (input.is_published !== undefined) set("is_published", input.is_published ? 1 : 0);
  set("updated_at", now);
  params.push(id);
  getDb().prepare(`UPDATE properties SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  const p = getProperty(id);
  if (!p) throw new Error("Property not found");
  return p;
}

export function deleteProperty(id: string): void {
  getDb().prepare("DELETE FROM properties WHERE id = ?").run(id);
}

/* ---------------- Scenes / Hotspots / Images ---------------- */

export function listScenes(propertyId: string): Scene[] {
  return normalizeRows<Scene>(
    getDb().prepare("SELECT * FROM scenes WHERE property_id = ? ORDER BY order_index ASC").all(propertyId)
  );
}

export function getScene(id: string): Scene | null {
  const row = getDb().prepare("SELECT * FROM scenes WHERE id = ?").get(id);
  return row ? normalizeRow<Scene>(row) : null;
}

export function createScene(input: Omit<Scene, "id" | "created_at">): Scene {
  const id = `scene_${Date.now()}`;
  getDb()
    .prepare(
      `INSERT INTO scenes (id, property_id, title, description, image_url, thumbnail_url, yaw, pitch, hfov,
        pitch_min, pitch_max, min_yaw, max_yaw, order_index, is_cover, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id, input.property_id, input.title, input.description ?? null, input.image_url,
      input.thumbnail_url ?? null, input.yaw, input.pitch, input.hfov, input.pitch_min, input.pitch_max,
      input.min_yaw ?? null, input.max_yaw ?? null, input.order_index, input.is_cover ? 1 : 0,
      new Date().toISOString()
    );
  const s = getScene(id);
  if (!s) throw new Error("Failed to create scene");
  return s;
}

export function updateScene(id: string, input: Partial<Scene>): Scene {
  const fields: string[] = [];
  const params: unknown[] = [];
  const set = (key: string, value: unknown) => { fields.push(`${key} = ?`); params.push(value); };
  if (input.title !== undefined) set("title", input.title);
  if (input.description !== undefined) set("description", input.description);
  if (input.image_url !== undefined) set("image_url", input.image_url);
  if (input.thumbnail_url !== undefined) set("thumbnail_url", input.thumbnail_url);
  if (input.yaw !== undefined) set("yaw", input.yaw);
  if (input.pitch !== undefined) set("pitch", input.pitch);
  if (input.hfov !== undefined) set("hfov", input.hfov);
  if (input.pitch_min !== undefined) set("pitch_min", input.pitch_min);
  if (input.pitch_max !== undefined) set("pitch_max", input.pitch_max);
  if (input.min_yaw !== undefined) set("min_yaw", input.min_yaw);
  if (input.max_yaw !== undefined) set("max_yaw", input.max_yaw);
  if (input.order_index !== undefined) set("order_index", input.order_index);
  if (input.is_cover !== undefined) set("is_cover", input.is_cover ? 1 : 0);
  params.push(id);
  getDb().prepare(`UPDATE scenes SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  const s = getScene(id);
  if (!s) throw new Error("Scene not found");
  return s;
}

export function deleteScene(id: string): void {
  getDb().prepare("DELETE FROM scenes WHERE id = ?").run(id);
}

export function listHotspots(sceneId: string): Hotspot[] {
  return normalizeRows<Hotspot>(
    getDb().prepare("SELECT * FROM hotspots WHERE scene_id = ? ORDER BY order_index ASC").all(sceneId)
  );
}

export function createHotspot(input: Omit<Hotspot, "id" | "created_at">): Hotspot {
  const id = `hs_${Date.now()}`;
  getDb()
    .prepare(
      `INSERT INTO hotspots (id, scene_id, type, yaw, pitch, target_scene_id, title, content, image_url, order_index, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id, input.scene_id, input.type, input.yaw, input.pitch,
      input.target_scene_id ?? null, input.title ?? null, input.content ?? null,
      input.image_url ?? null, input.order_index, new Date().toISOString()
    );
  const row = getDb().prepare("SELECT * FROM hotspots WHERE id = ?").get(id);
  if (!row) throw new Error("Failed to create hotspot");
  return normalizeRow<Hotspot>(row);
}

export function deleteHotspot(id: string): void {
  getDb().prepare("DELETE FROM hotspots WHERE id = ?").run(id);
}

export function listPropertyImages(propertyId: string): PropertyImage[] {
  return normalizeRows<PropertyImage>(
    getDb().prepare("SELECT * FROM property_images WHERE property_id = ? ORDER BY order_index ASC").all(propertyId)
  );
}

/* ---------------- Pricing / Blackouts ---------------- */

export function listPricingRules(propertyId: string): PricingRule[] {
  const rows = normalizeRows<PricingRule>(
    getDb().prepare("SELECT * FROM pricing_rules WHERE property_id = ? ORDER BY start_date ASC").all(propertyId)
  );
  return rows.map((r) => ({ ...r, weekdays: typeof r.weekdays === "string" ? JSON.parse(r.weekdays) : r.weekdays }));
}

export function createPricingRule(input: Omit<PricingRule, "id" | "created_at">): PricingRule {
  const id = `price_${Date.now()}`;
  getDb()
    .prepare(
      `INSERT INTO pricing_rules (id, property_id, name, type, start_date, end_date, weekdays, price_multiplier, min_nights, cleaning_fee, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id, input.property_id, input.name, input.type, input.start_date ?? null, input.end_date ?? null,
      JSON.stringify(input.weekdays), input.price_multiplier, input.min_nights, input.cleaning_fee,
      new Date().toISOString()
    );
  const row = getDb().prepare("SELECT * FROM pricing_rules WHERE id = ?").get(id);
  if (!row) throw new Error("Failed to create pricing rule");
  return normalizeRow<PricingRule>(row);
}

export function deletePricingRule(id: string): void {
  getDb().prepare("DELETE FROM pricing_rules WHERE id = ?").run(id);
}

export function listBlackouts(propertyId: string): Blackout[] {
  return normalizeRows<Blackout>(
    getDb().prepare("SELECT * FROM blackouts WHERE property_id = ? ORDER BY start_date ASC").all(propertyId)
  );
}

export function createBlackout(input: Omit<Blackout, "id" | "created_at">): Blackout {
  const id = `blackout_${Date.now()}`;
  getDb()
    .prepare("INSERT INTO blackouts (id, property_id, start_date, end_date, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, input.property_id, input.start_date, input.end_date, input.reason ?? null, new Date().toISOString());
  const row = getDb().prepare("SELECT * FROM blackouts WHERE id = ?").get(id);
  if (!row) throw new Error("Failed to create blackout");
  return normalizeRow<Blackout>(row);
}

export function deleteBlackout(id: string): void {
  getDb().prepare("DELETE FROM blackouts WHERE id = ?").run(id);
}

/* ---------------- Bookings ---------------- */

export function listBookings(propertyId?: string, status?: string): Booking[] {
  let sql = "SELECT * FROM bookings";
  const params: unknown[] = [];
  const wheres: string[] = [];
  if (propertyId) { wheres.push("property_id = ?"); params.push(propertyId); }
  if (status) { wheres.push("status = ?"); params.push(status); }
  if (wheres.length) sql += " WHERE " + wheres.join(" AND ");
  sql += " ORDER BY check_in ASC";
  return normalizeRows<Booking>(getDb().prepare(sql).all(params));
}

export function getBooking(id: string): Booking | null {
  const row = getDb().prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  return row ? normalizeRow<Booking>(row) : null;
}

export function createBooking(input: Omit<Booking, "id" | "created_at" | "updated_at">): Booking {
  const id = `book_${Date.now()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO bookings (id, property_id, agency_id, guest_name, guest_email, guest_phone, check_in, check_out,
        guests, nights, base_price, cleaning_fee, total_price, currency, status, source, staff_user_id, note,
        created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id, input.property_id, input.agency_id, input.guest_name, input.guest_email, input.guest_phone ?? null,
      input.check_in, input.check_out, input.guests, input.nights, input.base_price, input.cleaning_fee,
      input.total_price, input.currency, input.status, input.source, input.staff_user_id ?? null,
      input.note ?? null, now, now
    );
  const b = getBooking(id);
  if (!b) throw new Error("Failed to create booking");
  return b;
}

export function updateBooking(id: string, input: Partial<Booking>): Booking {
  const now = new Date().toISOString();
  const fields: string[] = [];
  const params: unknown[] = [];
  const set = (key: string, value: unknown) => { fields.push(`${key} = ?`); params.push(value); };
  if (input.guest_name !== undefined) set("guest_name", input.guest_name);
  if (input.guest_email !== undefined) set("guest_email", input.guest_email);
  if (input.guest_phone !== undefined) set("guest_phone", input.guest_phone);
  if (input.check_in !== undefined) set("check_in", input.check_in);
  if (input.check_out !== undefined) set("check_out", input.check_out);
  if (input.guests !== undefined) set("guests", input.guests);
  if (input.nights !== undefined) set("nights", input.nights);
  if (input.base_price !== undefined) set("base_price", input.base_price);
  if (input.cleaning_fee !== undefined) set("cleaning_fee", input.cleaning_fee);
  if (input.total_price !== undefined) set("total_price", input.total_price);
  if (input.currency !== undefined) set("currency", input.currency);
  if (input.status !== undefined) set("status", input.status);
  if (input.source !== undefined) set("source", input.source);
  if (input.staff_user_id !== undefined) set("staff_user_id", input.staff_user_id);
  if (input.note !== undefined) set("note", input.note);
  set("updated_at", now);
  params.push(id);
  getDb().prepare(`UPDATE bookings SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  const b = getBooking(id);
  if (!b) throw new Error("Booking not found");
  return b;
}

export function deleteBooking(id: string): void {
  getDb().prepare("DELETE FROM bookings WHERE id = ?").run(id);
}

/* ---------------- Activity log ---------------- */

export function logActivity(input: {
  agency_id: string; user_id?: string; action: string; subject: string; subject_id?: string; meta?: Record<string, unknown>;
}): void {
  const id = `act_${Date.now()}`;
  getDb()
    .prepare(
      "INSERT INTO activity_log (id, agency_id, user_id, action, subject, subject_id, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      id, input.agency_id, input.user_id ?? null, input.action, input.subject,
      input.subject_id ?? null, JSON.stringify(input.meta ?? {}), new Date().toISOString()
    );
}

export function listActivity(agencyId: string, limit = 50): ActivityLog[] {
  return normalizeRows<ActivityLog>(
    getDb()
      .prepare("SELECT * FROM activity_log WHERE agency_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(agencyId, limit)
  );
}

/* ---------------- Message templates ---------------- */

export function listMessageTemplates(agencyId: string): MessageTemplate[] {
  return normalizeRows<MessageTemplate>(
    getDb().prepare("SELECT * FROM message_templates WHERE agency_id = ? ORDER BY name ASC").all(agencyId)
  );
}

export function createMessageTemplate(input: Omit<MessageTemplate, "id" | "created_at">): MessageTemplate {
  const id = `tmpl_${Date.now()}`;
  getDb()
    .prepare(
      "INSERT INTO message_templates (id, agency_id, name, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(id, input.agency_id, input.name, input.subject ?? null, input.body, new Date().toISOString());
  const row = getDb().prepare("SELECT * FROM message_templates WHERE id = ?").get(id);
  if (!row) throw new Error("Failed to create template");
  return normalizeRow<MessageTemplate>(row);
}
