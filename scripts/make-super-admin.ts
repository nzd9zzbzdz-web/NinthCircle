/**
 * Grant (or revoke) platform super admin on a LIVE Firebase project.
 *
 * A super admin is the operator account for the whole DEPLOYMENT MODEL, not a
 * member of any one club. `requireOrgRole` short-circuits on the claim and
 * hands back role "admin" for every orgId, so one account administers every
 * club in the project, including clubs that do not exist yet. That is the
 * point: adding the eleventh club costs nothing here.
 *
 * The users/{uid} doc is the source of truth and the custom claim is the copy
 * the runtime reads, exactly as `syncUserClaims` has it. This script cannot
 * import that helper (it is server-only), so the rebuild is repeated below and
 * must stay in step with it.
 *
 *   FIREBASE_SERVICE_ACCOUNT_B64=<base64 of serviceAccount.json> \
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID=<firebase project id> \
 *   SUPER_EMAIL=you@example.com \
 *   npx tsx scripts/make-super-admin.ts
 *
 * To take the flag away again:
 *   SUPER_ADMIN_REVOKE=1 SUPER_EMAIL=you@example.com npx tsx scripts/make-super-admin.ts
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
import type { SessionClaims, UserDoc } from "../src/lib/types";

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-brotherhood-portal";
const SUPER_EMAIL = process.env.SUPER_EMAIL;
const SUPER_DISPLAY_NAME = process.env.SUPER_DISPLAY_NAME ?? "Platform Owner";
const REVOKE = process.env.SUPER_ADMIN_REVOKE === "1";

// Its own variable rather than ADMIN_EMAIL, which bootstrap.ts already uses for
// a club's founding admin. Sharing the name would let a value left in an env
// file from the last bootstrap silently elevate that club's president.
if (!SUPER_EMAIL) {
  console.error("Refusing to run: set SUPER_EMAIL to the account that should hold platform super admin.");
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    `Refusing to run: FIRESTORE_EMULATOR_HOST is ${process.env.FIRESTORE_EMULATOR_HOST}. This script is for LIVE only.\n` +
      "On emulators `npm run seed` already creates a super admin. If you did not set that variable in this shell, it came from an env file. Clear it and run again.",
  );
  process.exit(1);
}
if (!hasLiveCredentials()) {
  console.error("Refusing to run: no live credentials (FIREBASE_SERVICE_ACCOUNT_B64 or GOOGLE_APPLICATION_CREDENTIALS).");
  process.exit(1);
}

const app = scriptApp(PROJECT_ID);
const auth = getAuth(app);
const db: Firestore = getFirestore(app);

async function makeSuperAdmin() {
  console.log(`${REVOKE ? "Revoking" : "Granting"} super admin on project "${PROJECT_ID}" for ${SUPER_EMAIL}\n`);

  // Reuse the account when it exists. Revoking must never create one: being
  // asked to take a flag off an address that has no account means the address
  // is wrong, and creating it would report success for nothing.
  let uid: string;
  let created = false;
  try {
    uid = (await auth.getUserByEmail(SUPER_EMAIL!)).uid;
    console.log("  ✓ found existing auth account");
  } catch {
    if (REVOKE) {
      console.error(`\nNo auth account exists for ${SUPER_EMAIL}, so there is nothing to revoke.`);
      process.exit(1);
    }
    uid = (
      await auth.createUser({
        email: SUPER_EMAIL!,
        emailVerified: true,
        password: randomBytes(24).toString("base64url"), // placeholder; replaced via the reset link below
        displayName: SUPER_DISPLAY_NAME,
      })
    ).uid;
    created = true;
    console.log("  ✓ created auth account");
  }

  // Merge, so an account that is already a club member keeps its memberships,
  // display name and join date. A super admin does not need a member record
  // anywhere, but it is perfectly allowed to have one.
  const userRef = db.collection("users").doc(uid);
  const existing = (await userRef.get()).data() as UserDoc | undefined;
  await userRef.set(
    {
      email: SUPER_EMAIL,
      displayName: existing?.displayName ?? SUPER_DISPLAY_NAME,
      superAdmin: !REVOKE,
      memberships: existing?.memberships ?? {},
      createdAt: existing?.createdAt ?? Timestamp.now(),
    },
    { merge: true },
  );
  console.log(`  ✓ users/${uid} superAdmin = ${!REVOKE}`);

  // Rebuilt from the WHOLE doc, never patched in place. setCustomUserClaims
  // overwrites, so composing the claim from anything less than every
  // membership would delete the rest of them.
  const doc = (await userRef.get()).data() as UserDoc | undefined;
  const claims: SessionClaims = {};
  if (doc?.superAdmin) claims.superAdmin = true;
  const memberships = doc?.memberships ?? {};
  if (Object.keys(memberships).length > 0) {
    claims.orgs = {};
    for (const [orgId, m] of Object.entries(memberships)) {
      claims.orgs[orgId] = { r: m.role, m: m.memberId };
    }
  }
  await auth.setCustomUserClaims(uid, claims as object);
  // Matches syncUserClaims: the portal layout verifies with checkRevoked: true,
  // so an open session must not outlive the change. This is what makes a revoke
  // take effect now rather than whenever the cookie happens to expire.
  await auth.revokeRefreshTokens(uid);

  const orgList = Object.keys(claims.orgs ?? {});
  console.log(`  ✓ claims rebuilt (superAdmin: ${claims.superAdmin === true}, club memberships: ${orgList.length > 0 ? orgList.join(", ") : "none"})`);
  console.log("  ✓ existing sessions revoked");

  console.log("\n──────────────────────────────────────────────────────────────");
  if (REVOKE) {
    console.log("SUPER ADMIN REVOKED.\n");
    console.log(`${SUPER_EMAIL} now has only its ordinary club memberships${orgList.length > 0 ? `: ${orgList.join(", ")}` : " (none)"}.`);
  } else {
    console.log("SUPER ADMIN GRANTED.\n");
    console.log(`${SUPER_EMAIL} can now open the portal of EVERY club in project "${PROJECT_ID}" as an admin,`);
    console.log("including clubs bootstrapped later. No per-club setup is needed.\n");
    if (created) {
      const resetLink = await auth.generatePasswordResetLink(SUPER_EMAIL!);
      console.log("Set the password with this one-time link (open in a browser):\n");
      console.log(resetLink);
      console.log("");
    }
    console.log("Sign in on each club's own domain, at /<orgSlug>/volunteer-resources.");
    console.log("A deployment pinned with ORG_SLUG still serves only its own club, and super admin does not");
    console.log("change that: it decides WHO may enter a portal, not WHICH club a domain shows.");
  }
  console.log("──────────────────────────────────────────────────────────────");
}

makeSuperAdmin()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("make-super-admin failed:", e);
    process.exit(1);
  });
