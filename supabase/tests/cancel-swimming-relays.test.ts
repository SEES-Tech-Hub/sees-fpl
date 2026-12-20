// 20261220210409_cancel_swimming_relays.sql: the three swimming relays are cancelled.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261220210409_cancel_swimming_relays.sql";
const RELAYS = ["swimming-female-50m-relay", "swimming-male-50m-relay", "swimming-mixed-100m-relay"];
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  // A final for each relay, as on the live project.
  await db.exec("set session_replication_role = replica;");
  await db.query(
    `insert into public.fixtures (event_id, stage, kickoff_at)
     select e.id, 'final', '2026-12-08 10:00+00' from public.events e
     where e.slug = any($1) and not exists (select 1 from public.fixtures f where f.event_id = e.id)`,
    [RELAYS],
  );
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("swimming relays", () => {
  it("has every relay fixture cancelled", async () => {
    const { rows } = await db.query<{ slug: string; status: string }>(
      `select e.slug, f.status::text as status from public.fixtures f join public.events e on e.id = f.event_id
       where e.slug = any($1)`,
      [RELAYS],
    );
    expect(new Set(rows.map((r) => r.slug))).toEqual(new Set(RELAYS));
    expect(rows.every((r) => r.status === "cancelled")).toBe(true);
  });

});
