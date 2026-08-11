/**
 * Copy one club's emblems and their artwork onto another club, inside the same
 * Firebase project.
 *
 *   SOURCE_ORG=silent-souls TARGET_ORG=ninth-circle npx tsx scripts/copy-patches.ts
 *   ...add --apply to actually write. Without it this is a dry run.
 *
 * Why this exists: the 55 criminal-record emblems are DEFINITIONS in code
 * (CRIMINAL_PATCH_SEEDS), so Admin -> Activity Types can install them into any
 * club. Their ARTWORK is not. Art is uploaded per club into
 * `organizations/{orgId}/patchArt/{patchId}` and exists only in Firestore, so a
 * new club installs sixty emblems and shows sixty lettered fallback badges. For
 * an operator running several clubs off one deployment, re-uploading the same
 * sixty images by hand is the alternative to this script.
 *
 * What it will NOT do, because clubs sharing a database is not the same as
 * clubs sharing an identity:
 *
 *   - awardedPatches are never copied. Those are the source club's members'
 *     earned history; they belong to those people and to that roster, and
 *     copying them would invent achievements for members who did not earn them.
 *   - Only emblems (`emblem === true`) move. The worn patches are already
 *     identical in every club that seeded or bootstrapped, and the one that
 *     is not (brotherhoods-honor) is the one carrying the source club's NAME.
 *   - Any document whose text mentions the source club is refused, listed, and
 *     skipped. That is the backstop for the point above: a club renames a tier
 *     after itself and the copy silently plants that name in another club's
 *     portal. See `identityTerms`.
 *
 * Every write is merge-only and nothing is ever deleted, so a re-run is a
 * no-op and a partial run resumes cleanly.
 */
import { config } from "dotenv";
// NOT `.env.local`: that file is the emulator profile and sets
// FIRESTORE_EMULATOR_HOST, which this script refuses to run alongside.
config({ path: [".env.bootstrap", ".env"] });

import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { hasLiveCredentials, scriptApp } from "./lib/adminApp";
import { CRIMINAL_PATCH_SEEDS, RETIRED_PATCH_IDS } from "../src/lib/constants";

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const SOURCE_ORG = process.env.SOURCE_ORG;
const TARGET_ORG = process.env.TARGET_ORG;
const APPLY = process.argv.includes("--apply");

if (!SOURCE_ORG || !TARGET_ORG) {
  console.error(
    "Refusing: set SOURCE_ORG and TARGET_ORG.\n" +
      "  SOURCE_ORG=silent-souls TARGET_ORG=ninth-circle npx tsx scripts/copy-patches.ts",
  );
  process.exit(1);
}
if (SOURCE_ORG === TARGET_ORG) {
  console.error(`Refusing: SOURCE_ORG and TARGET_ORG are both "${SOURCE_ORG}".`);
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    `Refusing: FIRESTORE_EMULATOR_HOST is ${process.env.FIRESTORE_EMULATOR_HOST}. This script is for LIVE only.\n` +
      "If you did not set it in this shell, it came from an env file. Clear it and run again.",
  );
  process.exit(1);
}
if (!hasLiveCredentials()) {
  console.error(
    "Refusing: no live credentials (FIREBASE_SERVICE_ACCOUNT_B64 or GOOGLE_APPLICATION_CREDENTIALS).",
  );
  process.exit(1);
}

const db: Firestore = getFirestore(scriptApp(PROJECT_ID ?? "demo-brotherhood-portal"));

/**
 * Words that mean "this belongs to the source club". Drawn from the source org
 * document rather than hardcoded, so this keeps working for any pair of clubs.
 * Short and generic words are dropped: "MC" or "The" would match everything.
 */
function identityTerms(org: Record<string, unknown> | undefined): string[] {
  const raw = [org?.name, org?.publicName, org?.shortName, SOURCE_ORG]
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    // "Ravens of Death MC" should also catch a bare "Ravens".
    .flatMap((v) => [v, ...v.split(/[\s-]+/)]);
  const generic = new Set([
    "mc", "the", "of", "and", "club", "crew", "co", "inc", "llc", "foundation",
    "community", "motorcycle", "riders", "society",
  ]);
  return [...new Set(raw.map((t) => t.toLowerCase().trim()))].filter(
    (t) => t.length >= 4 && !generic.has(t),
  );
}

/**
 * Text that shipped in CRIMINAL_PATCH_SEEDS, which every club shares. Checking
 * against it is what keeps the guard from firing on a stock tier name: a club
 * called Ravens of Death contributes "death" as an identity term, and "Merchant
 * of Death" is then refused despite being a line of this repo's own source that
 * the target club would install from Admin anyway.
 *
 * So the scan below runs only over text the source club actually AUTHORED, which
 * is the only text that can carry its identity.
 */
const SEED_TEXT = new Map(
  CRIMINAL_PATCH_SEEDS.map((s) => [s.id, `${s.name} ${s.description}`]),
);

function isStockText(id: string, doc: Record<string, unknown>): boolean {
  return SEED_TEXT.get(id) === `${doc.name} ${doc.description}`;
}

/**
 * The prose fields only. Everything else on a patch is an enum, a number or a
 * coordinate, and running the scan over the whole document just adds ways to
 * match a substring of a stat key.
 */
function mentionsSourceClub(doc: Record<string, unknown>, terms: string[]): string | null {
  const hay = [doc.name, doc.description]
    .filter((v): v is string => typeof v === "string")
    .join(" ")
    .toLowerCase();
  return terms.find((t) => hay.includes(t)) ?? null;
}

async function main() {
  console.log(
    `${APPLY ? "COPYING" : "DRY RUN"}: ${SOURCE_ORG} -> ${TARGET_ORG}  (project ${PROJECT_ID})\n`,
  );

  const source = db.collection("organizations").doc(SOURCE_ORG!);
  const target = db.collection("organizations").doc(TARGET_ORG!);

  const [sourceSnap, targetSnap] = await Promise.all([source.get(), target.get()]);
  if (!sourceSnap.exists) throw new Error(`Source org ${SOURCE_ORG} does not exist.`);
  if (!targetSnap.exists) throw new Error(`Target org ${TARGET_ORG} does not exist.`);

  const terms = identityTerms(sourceSnap.data());
  console.log(`Identity guard, refusing anything containing: ${terms.join(", ")}\n`);

  // ── Emblem definitions ──
  const patches = await source.collection("patches").get();
  const emblems = patches.docs.filter((d) => d.data().emblem === true);

  const skipped: { id: string; term: string }[] = [];
  let stock = 0;
  const toCopy = emblems.filter((d) => {
    const data = d.data();
    if (isStockText(d.id, data)) {
      stock += 1;
      return true;
    }
    const hit = mentionsSourceClub(data, terms);
    if (hit) skipped.push({ id: d.id, term: hit });
    return !hit;
  });

  console.log(
    `patches: ${emblems.length} emblems in ${SOURCE_ORG}, ${toCopy.length} to copy ` +
      `(${stock} stock text, ${toCopy.length - stock} club-authored and cleared)`,
  );
  for (const s of skipped) {
    console.log(`   SKIPPED ${s.id}: mentions "${s.term}"`);
  }

  if (APPLY) {
    let batch = db.batch();
    let n = 0;
    for (const doc of toCopy) {
      batch.set(target.collection("patches").doc(doc.id), doc.data(), { merge: true });
      if (++n % 200 === 0) {
        await batch.commit();
        batch = db.batch();
      }
    }
    await batch.commit();
    console.log(`   wrote ${toCopy.length} emblem docs`);
  }

  // ── Artwork ──
  // Chunked well under the 10MB write limit: each data URL runs to ~30KB and a
  // full set is a megabyte and a half, so a single batch would be a gamble on
  // the average holding.
  const art = await source.collection("patchArt").get();
  const copyable = new Set(toCopy.map((d) => d.id));
  const artToCopy = art.docs.filter((d) => copyable.has(d.id));
  const orphanArt = art.docs.filter((d) => !copyable.has(d.id)).map((d) => d.id);

  const bytes = artToCopy.reduce((sum, d) => {
    const url = d.data()?.dataUrl;
    return sum + (typeof url === "string" ? url.length : 0);
  }, 0);
  console.log(
    `\npatchArt: ${art.size} in ${SOURCE_ORG}, ${artToCopy.length} to copy ` +
      `(~${(bytes / 1024 / 1024).toFixed(2)} MB)`,
  );
  if (orphanArt.length) {
    console.log(`   not copied (no matching emblem): ${orphanArt.join(", ")}`);
  }

  if (APPLY) {
    const CHUNK = 20;
    for (let i = 0; i < artToCopy.length; i += CHUNK) {
      const batch = db.batch();
      for (const doc of artToCopy.slice(i, i + CHUNK)) {
        const data = doc.data();
        batch.set(target.collection("patchArt").doc(doc.id), {
          dataUrl: data.dataUrl,
          // Kept, not restamped: this is the art's version, and patchArtUrl()
          // puts it in the `?v=` of an immutable response. A fresh timestamp
          // would be a lie about when the image last changed.
          updatedAt: data.updatedAt,
          // NOT kept. The source value is a uid on the other club's roster,
          // and a foreign uid in this tenant's audit trail resolves to nobody.
          updatedBy: `copy:${SOURCE_ORG}`,
        });
      }
      await batch.commit();
      console.log(`   wrote ${Math.min(i + CHUNK, artToCopy.length)}/${artToCopy.length}`);
    }
  }

  // ── Retire what the emblems replaced ──
  // The eight pre-ladder patches whose requirement stat stopped being loggable.
  // A club that still has them active shows eight patches nobody can earn, next
  // to the emblems that replaced them.
  const targetPatches = await target.collection("patches").get();
  const activeById = new Map(targetPatches.docs.map((d) => [d.id, d.data()?.active !== false]));
  const toRetire = RETIRED_PATCH_IDS.filter((id) => activeById.get(id) === true);
  console.log(`\nretire in ${TARGET_ORG}: ${toRetire.length} of ${RETIRED_PATCH_IDS.length}`);
  if (toRetire.length) console.log(`   ${toRetire.join(", ")}`);

  if (APPLY && toRetire.length) {
    const batch = db.batch();
    for (const id of toRetire) {
      batch.set(target.collection("patches").doc(id), { active: false }, { merge: true });
    }
    await batch.commit();
  }

  console.log(
    APPLY
      ? `\nDone. awardedPatches were NOT copied, by design.\n` +
          `Next: Admin -> Patches -> "Backfill awards" in ${TARGET_ORG}, so members ` +
          `already past a rung actually receive it.\n` +
          `Reference data is cached for up to an hour, so give the live site that ` +
          `long, or make any admin edit to flush the tag sooner.`
      : `\nDry run. Nothing was written. Re-run with --apply.`,
  );
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
