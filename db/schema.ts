import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const inspections = sqliteTable("inspections", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  placeName: text("place_name").notNull(),
  address: text("address").notNull(),
  normalizedAddress: text("normalized_address").notNull(),
  district: text("district").notNull().default(""),
  city: text("city").notNull(),
  latitude: real("latitude"),
  longitude: real("longitude"),
  inspectedAt: text("inspected_at").notNull(),
  inspectionType: text("inspection_type").notNull().default("Fiscalização"),
  status: text("status").notNull().default(""),
  team: text("team").notNull().default(""),
  referenceNumber: text("reference_number").notNull().default(""),
  notes: text("notes").notNull().default(""),
  duplicateReason: text("duplicate_reason").notNull().default(""),
  createdBy: text("created_by").notNull().default(""),
  sourceKey: text("source_key"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("idx_inspections_source_key")
    .on(table.sourceKey)
    .where(sql`${table.sourceKey} IS NOT NULL`),
]);

export const infoscipEvents = sqliteTable("infoscip_events", {
  eventId: text("event_id").primaryKey(),
  inspectionId: integer("inspection_id").references(() => inspections.id),
  payload: text("payload").notNull(),
  review: text("review").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const locationGeocodeCache = sqliteTable('location_geocode_cache', {
 queryKey: text('query_key').primaryKey(),
 payload: text('payload').notNull(),
 queriedAt: integer('queried_at').notNull(),
});
export const locationGeocodeControl = sqliteTable('location_geocode_control', {
 id: text('id').primaryKey(),
 nextAllowedAt: integer('next_allowed_at').notNull().default(0),
});
