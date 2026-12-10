// 20261210084848_cancel_athletics_men_relay.sql: the men's 4×100m relay is cancelled.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261210084848_cancel_athletics_men_relay.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await db.exec("set session_replication_role = replica;");
  await db.exec(`
    insert into public.fixtures (id, event_id, stage, kickoff_at)
    select '5bbdc983-bdfc-47ec-9b4e-01ceacd6cbdf', id, 'final', '2026-12-09 10:00+00' from public.events where slug = 'athletics-4x100m-relay-men'
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("men's 4×100m relay", () => {
  it("has every fixture cancelled", async () => {
    const { rows } = await db.query<{ status: string }>(
      `select f.status::text as status from public.fixtures f join public.events e on e.id = f.event_id
       where e.slug = 'athletics-4x100m-relay-men'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.status === "cancelled")).toBe(true);
  });
});
