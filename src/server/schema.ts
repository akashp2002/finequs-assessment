import type { Review } from "../lib/review";
import {
  pgSchema,
  jsonb,
  integer,
  text,
  primaryKey,
} from "drizzle-orm/pg-core";
import type { Outcome } from "../lib/demo";

const schema = pgSchema("finequs");
export const leads = schema.table("leads", {
  id: integer().primaryKey(),
  createdAt: text("created_at").notNull(),
  name: text().notNull(),
  phone: text().notNull(),
  amount: text().notNull(),
  source: text().notNull(),
  interest: text().notNull(),
  status: text().notNull(),
  follow: text().notNull(),
});
export const logs = schema.table(
  "call_logs",
  {
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id),
    review: jsonb().$type<Review>(),
    revision: integer().notNull(),
    outcome: text().$type<Outcome>().notNull(),
    notes: text().notNull(),
    follow: text().notNull(),
    at: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.leadId, t.revision] })],
);
