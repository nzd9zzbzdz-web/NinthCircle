/**
 * Which awards fill the diamond rail beside the character, and in what order.
 *
 * Split out of the profile page so the fallback rule is one function with a
 * test around it rather than a chain of expressions inside a server component.
 * The rule is small but load-bearing in two directions at once: it decides what
 * a member sees on the best-looking part of their profile, and it is the last
 * gate stopping a stale id from displaying an emblem nobody holds.
 *
 * Free of firebase-admin and `server-only` so the page and the tests share it.
 */

/**
 * @param earned  Every award the member currently holds, already in the
 *                automatic order (rarest first, then tier).
 * @param idOf    How to read a patch id off one of those entries.
 * @param savedIds The member's chosen rail, or undefined for the automatic pick.
 * @param slots   CHARACTER_SHOWCASE_SLOTS, the number of frames in the art.
 */
export function resolveShowcase<T>(
  earned: T[],
  idOf: (item: T) => string,
  savedIds: string[] | undefined,
  slots: number,
): {
  /** The saved choice, filtered to what is still held. Empty ⇒ automatic. */
  chosen: T[];
  /** What the stage actually renders, capped to the slot count. */
  rail: T[];
} {
  const byId = new Map(earned.map((item) => [idOf(item), item]));

  // Filtered against what is CURRENTLY held, not merely against what was valid
  // when saved. The save action checks the award exists, but reconciliation can
  // revoke one afterwards (patch-reconcile does exactly that when a threshold
  // is raised), and a rail is a claim about what you earned.
  //
  // Deduped as well: the schema refuses duplicates on write, but a document
  // written before that schema existed, or by a script, has no such promise.
  const seen = new Set<string>();
  const chosen: T[] = [];
  for (const id of savedIds ?? []) {
    if (seen.has(id)) continue;
    const item = byId.get(id);
    if (!item) continue;
    seen.add(id);
    chosen.push(item);
  }

  // A chosen rail is honoured even when it is shorter than the slot count:
  // showing one emblem is a choice, and topping it up with the automatic pick
  // would put things back that the member deliberately took off.
  return { chosen, rail: (chosen.length ? chosen : earned).slice(0, slots) };
}
