/**
 * Bootstrap a LIVE Firebase project for a new club:
 *   - seeds ONLY the structure (branding, ranks, activity types, patches)
 *   - creates ONE admin account (no demo members, no shared-password accounts)
 *   - prints a one-time "set your password" link for that admin
 *
 * Safe to re-run: structure is upserted, org counters are left alone if the org
 * already exists, and the admin account is reused if it already exists.
 *
 *   FIREBASE_SERVICE_ACCOUNT_B64=<base64 of serviceAccount.json> \
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID=<firebase project id> \
 *   ORG_ID=ninth-circle ADMIN_EMAIL=you@example.com \
 *   npx tsx scripts/bootstrap.ts
 *
 * (GOOGLE_APPLICATION_CREDENTIALS=<serviceAccount.json> works too.)
 */
import { config } from "dotenv";
// NOT `.env.local`. In this repo that file is the emulator profile: it sets
// FIRESTORE_EMULATOR_HOST, which this script refuses to run alongside, so
// loading it here would make a correctly-configured live run abort.
config({ path: [".env.bootstrap", ".env"] });

import { randomBytes } from "node:crypto";
import { hasLiveCredentials, scriptApp } from "./lib/adminApp";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import {
  ACTIVITY_TYPE_SEEDS,
  CRIMINAL_PATCH_SEEDS,
  DEFAULT_RANKS,
  RETIRED_PATCH_IDS,
  rankDocId,
} from "../src/lib/constants";
import { writeCutConfig } from "./lib/writeCutConfig";
import {
  ORG_DISPLAY_NAME,
  ORG_LEGAL_NAME,
  ORG_LOCATION,
  ORG_PUBLIC_NAME,
  portalBranding,
  publicBranding,
} from "./lib/branding";
import type { Branding, Patch, SessionClaims, StatKey, UserDoc } from "../src/lib/types";

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-brotherhood-portal";
const ORG_ID = process.env.ORG_ID ?? "ninth-circle";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_ROAD_NAME = process.env.ADMIN_ROAD_NAME ?? "Prez";
const ADMIN_DISPLAY_NAME = process.env.ADMIN_DISPLAY_NAME ?? "Club President";

if (!ADMIN_EMAIL) {
  console.error("Refusing to bootstrap: set ADMIN_EMAIL to the founding admin's email.");
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    `Refusing to bootstrap: FIRESTORE_EMULATOR_HOST is ${process.env.FIRESTORE_EMULATOR_HOST}. This script is for LIVE only.\n` +
      "If you did not set it in this shell, it came from an env file. Clear it and run again.",
  );
  process.exit(1);
}
if (!hasLiveCredentials()) {
  console.error("Refusing to bootstrap: no live credentials (FIREBASE_SERVICE_ACCOUNT_B64 or GOOGLE_APPLICATION_CREDENTIALS).");
  process.exit(1);
}

const app = scriptApp(PROJECT_ID);
const auth = getAuth(app);
const db: Firestore = getFirestore(app);

// ── Patches (same definitions as the demo seed) ────────────────────────
type PatchSeed = Omit<Patch, "id"> & { id: string };
const p = (
  id: string, name: string, category: Patch["category"], description: string, tier: number,
  requirement: { statKey: StatKey; threshold: number } | null, surface: "front" | "back", u: number, v: number,
): PatchSeed => ({
  id, name, category, description, tier, requirement,
  manual: requirement === null, active: true,
  defaultPlacement: { surface, u, v, scale: 0.8, rotationDeg: 0 },
});

const PATCHES: PatchSeed[] = [
  p("road-warrior", "Road Warrior", "activity", "Complete 10 club runs.", 1, { statKey: "clubRuns", threshold: 10 }, "front", 0.3, 0.42),
  p("iron-rider", "Iron Rider", "activity", "Complete 50 club runs.", 2, { statKey: "clubRuns", threshold: 50 }, "front", 0.3, 0.52),
  p("faithful", "Faithful", "activity", "Attend 10 church meetings.", 1, { statKey: "churchAttendance", threshold: 10 }, "front", 0.7, 0.42),
  p("dedicated-soul", "Dedicated Soul", "activity", "Attend 25 church meetings.", 2, { statKey: "churchAttendance", threshold: 25 }, "front", 0.7, 0.52),
  // Criminal record emblems (CRIMINAL_PATCH_SEEDS — the five-tier ladders
  // derived from PATCH_LADDERS) replace the retired club set here, exactly as
  // in the demo seed; see RETIRED_PATCH_IDS in constants. Leaving them out is
  // what made a bootstrapped club open with 15 patches and no emblem ladders
  // at all, while a seeded one got the full set. `rarity` is carried through
  // rather than left to writeCutConfig's tier backfill, which would disagree
  // with the sync action on any tier that sets its own. `emblem` keeps them
  // off the cut.
  ...CRIMINAL_PATCH_SEEDS.map((c) => ({
    ...p(c.id, c.name, c.category, c.description, c.tier, c.requirement, c.surface, c.u, c.v),
    rarity: c.rarity,
    emblem: c.emblem,
  })),
  p("presidents-citation", "President's Citation", "recognition", "Awarded personally by the President for exceptional service.", 3, null, "front", 0.5, 0.68),
  p("brotherhoods-honor", "Brotherhood's Honor", "recognition", "Awarded by club vote for embodying the spirit of the club.", 3, null, "front", 0.5, 0.78),
  p("war-veteran", "War Veteran", "legendary", "Stood their ground when the club needed them most. Manual award.", 4, null, "back", 0.5, 0.45),
];

async function bootstrap() {
  console.log(`Bootstrapping LIVE project ${PROJECT_ID} (org: ${ORG_ID})`);
  console.log(`Founding admin: ${ADMIN_EMAIL}\n`);

  const org = db.collection("organizations").doc(ORG_ID);
  const orgSnap = await org.get();

  if (!orgSnap.exists) {
    await org.set({
      name: ORG_LEGAL_NAME,
      publicName: ORG_PUBLIC_NAME,
      slug: ORG_ID,
      status: "active",
      features: { gallery: true, votes: true, cut3d: false },
      memberCount: 1, // the founding admin
      lastMemberNumber: 1,
      foundedAt: Timestamp.now(),
      createdAt: Timestamp.now(),
    });
    console.log("  ✓ created organization");
  } else {
    console.log("  • organization already exists — leaving counters untouched");
  }

  await org.collection("branding").doc("portal").set(portalBranding);
  await org.collection("branding").doc("public").set(publicBranding);
  console.log("  ✓ branding (portal + public)");

  const rankIdByName = new Map<string, string>();
  for (const rank of DEFAULT_RANKS) {
    const id = rankDocId(rank.name);
    rankIdByName.set(rank.name, id);
    await org.collection("ranks").doc(id).set({
      name: rank.name,
      order: rank.order,
      isOfficer: rank.isOfficer,
      tab: { text: rank.name.toUpperCase(), surface: "front", u: 0.5, v: 0.16, scale: 1 },
    });
  }
  console.log(`  ✓ ${DEFAULT_RANKS.length} ranks`);

  for (const [i, t] of ACTIVITY_TYPE_SEEDS.entries()) {
    const id = t.name.toLowerCase().replace(/[^a-z]+/g, "-");
    await org.collection("activityTypes").doc(id).set({
      name: t.name,
      statKey: t.statKey,
      requiresProof: t.requiresProof,
      allowQuantity: t.allowQuantity,
      defaultQuantity: 1,
      icon: t.icon,
      active: true,
      order: i + 1,
    });
  }
  console.log(`  ✓ ${ACTIVITY_TYPE_SEEDS.length} activity types`);

  for (const { id, ...patch } of PATCHES) {
    await org.collection("patches").doc(id).set(patch);
  }

  // Re-running against a club bootstrapped before the emblem split: the eight
  // patches whose requirement stat is no longer loggable have to come off the
  // board, or they sit there unearnable forever. Deactivate rather than delete,
  // same as syncDefaultActivityTypes — an award already granted still has to
  // resolve a name.
  let patchesRetired = 0;
  for (const id of RETIRED_PATCH_IDS) {
    const ref = org.collection("patches").doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.active === false) continue;
    await ref.set({ active: false }, { merge: true });
    patchesRetired += 1;
  }
  console.log(
    `  ✓ ${PATCHES.length} patches (${CRIMINAL_PATCH_SEEDS.length} criminal-record emblems)` +
      (patchesRetired ? `, ${patchesRetired} retired` : ""),
  );

  // ── Founding admin ──
  let uid: string;
  try {
    uid = (await auth.getUserByEmail(ADMIN_EMAIL!)).uid;
    console.log("  • admin auth account already exists — reusing");
  } catch {
    uid = (
      await auth.createUser({
        email: ADMIN_EMAIL!,
        emailVerified: true,
        password: randomBytes(24).toString("base64url"), // placeholder; replaced via reset link below
        displayName: ADMIN_DISPLAY_NAME,
      })
    ).uid;
    console.log("  ✓ created admin auth account");
  }

  const memberId = "m-founder";
  await org.collection("members").doc(memberId).set(
    {
      uid,
      displayName: ADMIN_DISPLAY_NAME,
      roadName: ADMIN_ROAD_NAME,
      rankId: rankIdByName.get("President"),
      status: "patched",
      joinDate: Timestamp.now(),
      memberNumber: 1,
      stats: {},
      patchCount: 0,
      createdAt: Timestamp.now(),
    },
    { merge: true },
  );
  await db.collection("users").doc(uid).set(
    {
      email: ADMIN_EMAIL,
      displayName: ADMIN_DISPLAY_NAME,
      memberships: { [ORG_ID]: { memberId, role: "admin" } },
      createdAt: Timestamp.now(),
    },
    { merge: true },
  );
  // Claims are rebuilt from the WHOLE users doc, never replaced with just this
  // org. setCustomUserClaims overwrites rather than merges, so writing only
  // ORG_ID here deleted every other membership the account held: bootstrapping a
  // second club onto an existing admin locked them out of the first one, and the
  // users doc (merge: true) still said they had access. Same rebuild as
  // syncUserClaims, which a script cannot import because it is server-only.
  const userSnap = await db.collection("users").doc(uid).get();
  const userDoc = userSnap.data() as UserDoc | undefined;
  const claims: SessionClaims = {};
  if (userDoc?.superAdmin) claims.superAdmin = true;
  const memberships = userDoc?.memberships ?? {};
  if (Object.keys(memberships).length > 0) {
    claims.orgs = {};
    for (const [id, m] of Object.entries(memberships)) {
      claims.orgs[id] = { r: m.role, m: m.memberId };
    }
  }
  await auth.setCustomUserClaims(uid, claims as object);
  // Matches syncUserClaims: stale sessions must die, since the portal layout
  // verifies with checkRevoked: true.
  await auth.revokeRefreshTokens(uid);
  console.log(
    `  ✓ admin member record + membership + claims (orgs: ${Object.keys(claims.orgs ?? {}).join(", ")})`,
  );

  // Digital Cut config (M8): vest surfaces, slots, rank visuals, patch rarity.
  const cut = await writeCutConfig(db, ORG_ID, { orgName: ORG_DISPLAY_NAME, location: ORG_LOCATION });
  console.log(
    `  ✓ digital cut: ${cut.vestSurfaces} vest surfaces, ${cut.rankVisuals} rank visuals, ${cut.patchesBackfilled} patches tagged`,
  );

  const resetLink = await auth.generatePasswordResetLink(ADMIN_EMAIL!);
  console.log("\n──────────────────────────────────────────────────────────────");
  console.log("BOOTSTRAP COMPLETE.\n");
  console.log(`Set your password with this one-time link (open in a browser):\n`);
  console.log(resetLink);
  console.log(`\nThen sign in at  /${ORG_ID}/volunteer-resources  with  ${ADMIN_EMAIL}`);
  console.log(`Your road name is "${ADMIN_ROAD_NAME}" — rename it any time in the portal's Members admin.`);
  console.log("──────────────────────────────────────────────────────────────");
}

bootstrap()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Bootstrap failed:", e);
    process.exit(1);
  });
