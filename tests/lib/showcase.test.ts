import { describe, expect, it } from "vitest";
import { resolveShowcase } from "@/lib/showcase";

/**
 * The rail beside the character. These pin the two things that make it
 * trustworthy: it never shows an award the member does not hold, and a member
 * who has chosen keeps exactly what they chose.
 */

const SLOTS = 4;
// Stand-ins for `{award, patch}` pairs, already in the automatic order.
const earned = ["legendary", "epic", "rare", "common", "spare"].map((id) => ({ id }));
const idOf = (item: { id: string }) => item.id;
const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("resolveShowcase", () => {
  it("falls back to the automatic pick when nothing is chosen", () => {
    const { chosen, rail } = resolveShowcase(earned, idOf, undefined, SLOTS);
    expect(chosen).toEqual([]);
    expect(ids(rail)).toEqual(["legendary", "epic", "rare", "common"]);
  });

  it("treats an empty saved list as automatic, not as an empty rail", () => {
    // Clearing the choice is how a member goes back to automatic, so [] and
    // absent have to mean the same thing.
    const { rail } = resolveShowcase(earned, idOf, [], SLOTS);
    expect(ids(rail)).toHaveLength(SLOTS);
  });

  it("honours the chosen order rather than the automatic one", () => {
    const { rail } = resolveShowcase(earned, idOf, ["common", "legendary"], SLOTS);
    expect(ids(rail)).toEqual(["common", "legendary"]);
  });

  it("does not top a short choice up with the automatic pick", () => {
    // Taking three off the rail is a decision. Refilling the slots would undo it.
    const { rail } = resolveShowcase(earned, idOf, ["rare"], SLOTS);
    expect(ids(rail)).toEqual(["rare"]);
  });

  it("drops an id the member no longer holds", () => {
    // patch-reconcile can revoke an award after the rail was saved.
    const { chosen, rail } = resolveShowcase(
      earned,
      idOf,
      ["epic", "revoked", "common"],
      SLOTS,
    );
    expect(ids(chosen)).toEqual(["epic", "common"]);
    expect(ids(rail)).toEqual(["epic", "common"]);
  });

  it("falls back to automatic when every saved id has gone stale", () => {
    const { rail } = resolveShowcase(earned, idOf, ["gone", "also-gone"], SLOTS);
    expect(ids(rail)).toEqual(["legendary", "epic", "rare", "common"]);
  });

  it("dedupes a saved list written before the schema refused duplicates", () => {
    const { rail } = resolveShowcase(earned, idOf, ["rare", "rare", "epic"], SLOTS);
    expect(ids(rail)).toEqual(["rare", "epic"]);
  });

  it("never renders more than the slot count", () => {
    const { rail } = resolveShowcase(
      earned,
      idOf,
      ["legendary", "epic", "rare", "common", "spare"],
      SLOTS,
    );
    expect(rail).toHaveLength(SLOTS);
  });

  it("handles a member with nothing earned", () => {
    const { chosen, rail } = resolveShowcase([], idOf, ["legendary"], SLOTS);
    expect(chosen).toEqual([]);
    expect(rail).toEqual([]);
  });
});
