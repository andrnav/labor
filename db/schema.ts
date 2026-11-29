import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { ItemMeta } from "@/lib/types";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("worker"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  inLab: boolean("in_lab").notNull().default(false),
  inLabSince: timestamp("in_lab_since", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const sections = pgTable("sections", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("📦"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    sectionId: integer("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("📦"),
    kind: text("kind").notNull().default("standard"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("categories_section_idx").on(t.sectionId)],
);

export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    groupName: text("group_name"),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    notes: text("notes").notNull().default(""),
    code: text("code").notNull().default(""),
    unit: text("unit").notNull().default("vnt."),
    quantity: doublePrecision("quantity").notNull().default(0),
    minQuantity: doublePrecision("min_quantity").notNull().default(0),
    qrEnabled: boolean("qr_enabled").notNull().default(false),
    qrStep: doublePrecision("qr_step").notNull().default(1),
    qrToken: text("qr_token").notNull().unique(),
    color: text("color"),
    preset: text("preset"),
    meta: jsonb("meta").$type<ItemMeta>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("items_category_idx").on(t.categoryId)],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    sectionId: integer("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    itemId: integer("item_id").references(() => items.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    quantity: doublePrecision("quantity").notNull().default(1),
    unit: text("unit").notNull().default(""),
    note: text("note").notNull().default(""),
    orderedById: integer("ordered_by_id").references(() => users.id, { onDelete: "set null" }),
    orderedByName: text("ordered_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    receivedByName: text("received_by_name"),
  },
  (t) => [index("orders_section_idx").on(t.sectionId)],
);

export const movements = pgTable(
  "movements",
  {
    id: serial("id").primaryKey(),
    itemId: integer("item_id").references(() => items.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    userName: text("user_name").notNull(),
    delta: doublePrecision("delta").notNull(),
    quantityAfter: doublePrecision("quantity_after").notNull(),
    unit: text("unit").notNull().default(""),
    type: text("type").notNull().default("adjust"),
    undone: boolean("undone").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("movements_item_idx").on(t.itemId), index("movements_created_idx").on(t.createdAt)],
);
