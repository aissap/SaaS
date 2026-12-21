export type Role = "owner" | "agent";
export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type BookingSource = "guest" | "staff";
export type HotspotType = "scene" | "info";

export interface Agency {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  currency: string;
  brand_color: string;
  logo_url?: string | null;
  created_at: string;
}

export interface User {
  id: string;
  agency_id: string;
  email: string;
  password_hash: string;
  role: Role;
  name?: string | null;
  created_at: string;
}

export interface Property {
  id: string;
  agency_id: string;
  title: string;
  slug: string;
  description?: string | null;
  location: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  price_per_night: number;
  currency: string;
  max_guests: number;
  bedrooms: number;
  bathrooms: number;
  sq_meters?: number | null;
  amenities: string[];
  policies: Record<string, unknown>;
  cover_image?: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Scene {
  id: string;
  property_id: string;
  title: string;
  description?: string | null;
  image_url: string;
  thumbnail_url?: string | null;
  yaw: number;
  pitch: number;
  hfov: number;
  pitch_min: number;
  pitch_max: number;
  min_yaw?: number | null;
  max_yaw?: number | null;
  order_index: number;
  is_cover: boolean;
  created_at: string;
}

export interface Hotspot {
  id: string;
  scene_id: string;
  type: HotspotType;
  yaw: number;
  pitch: number;
  target_scene_id?: string | null;
  title?: string | null;
  content?: string | null;
  image_url?: string | null;
  order_index: number;
  created_at: string;
}

export interface PropertyImage {
  id: string;
  property_id: string;
  url: string;
  alt?: string | null;
  order_index: number;
  is_cover: boolean;
  created_at: string;
}

export interface PricingRule {
  id: string;
  property_id: string;
  name: string;
  type: "seasonal" | "weekend";
  start_date?: string | null;
  end_date?: string | null;
  weekdays: number[];
  price_multiplier: number;
  min_nights: number;
  cleaning_fee: number;
  created_at: string;
}

export interface Blackout {
  id: string;
  property_id: string;
  start_date: string;
  end_date: string;
  reason?: string | null;
  created_at: string;
}

export interface Booking {
  id: string;
  property_id: string;
  agency_id: string;
  guest_name: string;
  guest_email: string;
  guest_phone?: string | null;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  base_price: number;
  cleaning_fee: number;
  total_price: number;
  currency: string;
  status: BookingStatus;
  source: BookingSource;
  staff_user_id?: string | null;
  note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  agency_id: string;
  user_id?: string | null;
  action: string;
  subject: string;
  subject_id?: string | null;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface MessageTemplate {
  id: string;
  agency_id: string;
  name: string;
  subject?: string | null;
  body: string;
  created_at: string;
}

export interface QuoteResult {
  base_price: number;
  cleaning_fee: number;
  total_price: number;
  nights: number;
  multiplier_applied: number;
  rule_name?: string | null;
}

export interface AuthSession {
  userId: string;
  email: string;
  role: Role;
  agencyId: string;
}
