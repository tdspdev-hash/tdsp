import { expect, test } from "@playwright/test";
import { hasEntitlement, higherCategoryOnly, parseMemberAccess } from "../lib/membership/entitlements";

// Pure logic only (no browser, no database): how the app reads and guards what the SERVER returned.
// These do not prove the database enforces anything; that needs the SQL behaviour tests (0005).

test.describe("entitlement parsing and guards", () => {
  const active = { status: "active", category: "hai", member_number: "TDSP/0001/2026", entitlements: [{ key: "member.profile", access: "unlimited" }, { key: "member.professional_advice", access: "limited", usage_limit: 3, limit_period: "month" }] };

  test("a well-formed active answer keeps its entitlements and limits", () => {
    const a = parseMemberAccess(active)!;
    expect(a.status).toBe("active");
    expect(a.category).toBe("hai");
    expect(a.entitlements).toHaveLength(2);
    expect(a.entitlements[1]).toMatchObject({ access: "limited", usageLimit: 3, limitPeriod: "month" });
    expect(hasEntitlement(a, "member.professional_advice")).toBe(true);
    expect(hasEntitlement(a, "member.premium_services")).toBe(false); // lower never gets higher
  });

  test("a suspended, ended or expired membership holds NO entitlement even if the server sent some", () => {
    for (const status of ["suspended", "ended", "expired"]) {
      const a = parseMemberAccess({ ...active, status })!;
      expect(a.entitlements).toEqual([]);
      expect(hasEntitlement(a, "member.profile")).toBe(false);
    }
  });

  test("tampering with a client-side object cannot help: the guard needs status active AND the key", () => {
    expect(hasEntitlement({ status: "suspended", entitlements: [{ key: "member.premium_services", access: "unlimited", usageLimit: null, limitPeriod: null }] }, "member.premium_services")).toBe(false);
    expect(hasEntitlement({ status: "none", entitlements: [] }, "member.profile")).toBe(false);
  });

  test("anything unexpected is no access, not a guess", () => {
    for (const bad of [null, undefined, "active", 5, {}, { status: "gold" }, { status: ["active"] }]) expect(parseMemberAccess(bad)).toBeNull();
    expect(parseMemberAccess({ status: "active", category: "platinum", entitlements: "all" })).toMatchObject({ category: null, entitlements: [] });
    const messy = parseMemberAccess({ status: "active", category: "kawaida", entitlements: [null, 7, { key: 1 }, { key: "member.x", access: "everything" }, { key: "member.resources.basic", access: "unlimited" }] })!;
    expect(messy.entitlements.map((e) => e.key)).toEqual(["member.resources.basic"]);
  });

  test("higher-category list only offers what a HIGHER category adds and the member lacks", () => {
    const m = [
      { category: "kawaida" as const, key: "member.training.general", access: "limited" as const, usageLimit: 5, limitPeriod: "month" as const },
      { category: "hai" as const, key: "member.professional_advice", access: "unlimited" as const, usageLimit: null, limitPeriod: null },
      { category: "premium" as const, key: "member.premium_services", access: "unlimited" as const, usageLimit: null, limitPeriod: null },
    ];
    const held = [{ key: "member.training.general", access: "limited" as const, usageLimit: 5, limitPeriod: "month" as const }];
    expect(higherCategoryOnly("kawaida", held, m).map((r) => r.key)).toEqual(["member.professional_advice", "member.premium_services"]);
    expect(higherCategoryOnly("hai", held, m).map((r) => r.key)).toEqual(["member.premium_services"]);
    expect(higherCategoryOnly("premium", held, m)).toEqual([]);
  });
});
