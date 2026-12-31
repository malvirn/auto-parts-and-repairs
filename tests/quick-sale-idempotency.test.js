import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261231213000_quick_sale_idempotency_and_staff_access.sql", import.meta.url), "utf8");
const shop = readFileSync(new URL("../js/shop.js", import.meta.url), "utf8");

describe("Quick Sale checkout safety", () => {
  it("allows the configured staff, accounting and admin access levels", () => {
    expect(migration).toContain("public.current_access_level() < 1");
  });

  it("stores a unique request per authenticated user and checkout key", () => {
    expect(migration).toMatch(/primary key \(user_id, idempotency_key\)/i);
    expect(migration).toMatch(/on conflict \(user_id, idempotency_key\) do nothing/i);
  });

  it("serializes duplicate requests and returns the original completed sale", () => {
    expect(migration).toMatch(/for update/i);
    expect(migration).toMatch(/if v_result is not null then\s+return v_result/i);
    expect(migration).toContain("public.complete_quick_sale(");
  });

  it("uses a stable request key for retries and changes it when checkout details change", () => {
    expect(shop).toContain("pendingQuickSaleKey");
    expect(shop).toContain("pendingQuickSaleFingerprint !== fingerprint");
    expect(shop).toContain('supabase.rpc("complete_quick_sale_idempotent"');
  });

  it("only falls back to the older RPC when the new function is missing", () => {
    expect(shop).toMatch(/missingIdempotencyRpc/);
    expect(shop).toMatch(/\["PGRST202", "42883"\]/);
    expect(shop).toContain('supabase.rpc("complete_quick_sale", checkoutArgs)');
  });
});
