/**
 * Remove an account's MEMBER RECORD from one club, without touching the
 * account itself or its standing in any other club.
 *
 * This is for the operator case. `bootstrap.ts` gives a club's founding admin a
 * member record, because a club normally wants its president on the roster. A
 * platform super admin does not: they want to see the portal, not appear in it.
 * Left in place that record shows up on the roster, in the chain of command and
 * in standings as a member who never rides.
 *
 * The runtime already has `deleteMember` and this deliberately does NOT replace
 * it. That action refuses two cases this one exists to serve:
 *
 *   - "You cannot delete your own member record", because an org admin doing so
 *     would strip their own claims mid-request and lock themselves out.
 *   - "This is the last admin", because an org with no admin has no way back in.
 *
 * Both guards assume access comes from the membership being deleted. For a
 * super admin it does not: `requireOrgRole` short-circuits on the claim, so the
 * account keeps full admin on the club with no member record at all. That is
 * why this script REQUIRES the target to be a super admin, and refuses
 * otherwise. It is the only thing making the operation safe.
 *
 * Cleanup mirrors `deleteMember` step for step. Keep them in step.
 *
 *   FIREBASE_SERVICE_ACCOUNT_B64=<base64 of serviceAccount.json> \
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID=<firebase project id> \
 *   ORG_ID=ninth-circle MEMBER_EMAIL=you@example.com \
 *   npx tsx scripts/detach-member.ts
 *
 * Add DRY_RUN=1 to print what would happen and write nothing.
 */
import { config } from "dotenv";
// NOT `.env.local`: that file is the emulator profile and sets
// FIRESTORE_EMULATOR_HOST, which this script refuses to run alongside.
config({ path: [".env.bootstrap", ".env"] });

import { hasLiveCredentials, scriptApp } from "./lib/adminApp";
import { getAuth } from "firebase-admin/auth";
import {
  getFirestore,
  FieldPath,
  FieldValue,
  type Firestore,
} from "firebase-admin/firestore";
import type { SessionClaims, UserDoc } from "../src/lib/types";

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-brotherhood-portal";
const ORG_ID = process.env.ORG_ID;
const MEMBER_EMAIL = process.env.MEMBER_EMAIL;
const DRY_RUN = process.env.DRY_RUN === "1";

if (!ORG_ID || !MEMBER_EMAIL) {
  console.error("Refusing to run: set ORG_ID and MEMBER_EMAIL.");
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    `Refusing to run: FIRESTORE_EMULATOR_HOST is ${process.env.FIRESTORE_EMULATOR_HOST}. This script is for LIVE only.`,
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

async function detach() {
  console.log(`${DRY_RUN ? "[DRY RUN] " : ""}Detaching ${MEMBER_EMAIL} from "${ORG_ID}" in project "${PROJECT_ID}"\n`);

  const user = await auth.getUserByEmail(MEMBER_EMAIL!);
  const userRef = db.collection("users").doc(user.uid);
  const userDoc = (await userRef.get()).data() as UserDoc | undefined;

  // The invariant this whole script rests on. Without the claim, removing the
  // membership would be exactly the lockout deleteMember refuses to perform.
  if (!userDoc?.superAdmin) {
    console.error(
      `Refusing: ${MEMBER_EMAIL} is not a super admin, so removing this membership could remove their only way into the club.\n` +
        "Grant it first with scripts/make-super-admin.ts, or use Admin > Members from another admin account.",
    );
    process.exit(1);
  }

  const membership = userDoc.memberships?.[ORG_ID!];
  const memberId = membership?.memberId;
  if (!memberId) {
    console.log(`  Nothing to do: no membership in "${ORG_ID}".`);
    return;
  }

  const org = db.collection("organizations").doc(ORG_ID!);
  const memberRef = org.collection("members").doc(memberId);
  const memberSnap = await memberRef.get();
  const member = memberSnap.data();
  console.log(`  member record: ${memberId} "${member?.roadName ?? "?"}" No.${member?.memberNumber ?? "?"} status=${member?.status ?? "?"}`);

  // Counted before the deletes so the dry run reports the real blast radius.
  const counts: Record<string, number> = {};
  for (const collection of ["awardedPatches", "activities"] as const) {
    counts[collection] = (
      await org.collection(collection).where("memberId", "==", memberId).get()
    ).size;
  }
  const cutSnap = await org.collection("cutLayouts").doc(memberId).get();
  const sponsored = await org.collection("members").where("sponsorMemberId", "==", memberId).get();
  console.log(
    `  attached: awardedPatches=${counts.awardedPatches} activities=${counts.activities} cutLayout=${cutSnap.exists} sponsoredMembers=${sponsored.size}`,
  );

  if (DRY_RUN) {
    console.log("\n[DRY RUN] Nothing written. Re-run without DRY_RUN=1 to apply.");
    return;
  }

  // 1. Membership and claims first, same ordering as deleteMember: if a later
  //    step throws, a record with no access is recoverable, the reverse is not.
  //    FieldPath rather than a dotted string, because a slug like
  //    "silent-souls" is not a valid unquoted field path.
  await userRef.set({ memberships: { [ORG_ID!]: FieldValue.delete() } }, { merge: true });
  const fresh = (await userRef.get()).data() as UserDoc | undefined;
  const claims: SessionClaims = {};
  if (fresh?.superAdmin) claims.superAdmin = true;
  const remaining = fresh?.memberships ?? {};
  if (Object.keys(remaining).length > 0) {
    claims.orgs = {};
    for (const [id, m] of Object.entries(remaining)) {
      claims.orgs[id] = { r: m.role, m: m.memberId };
    }
  }
  await auth.setCustomUserClaims(user.uid, claims as object);
  await auth.revokeRefreshTokens(user.uid);
  console.log(`  ✓ membership removed, claims rebuilt (superAdmin: ${claims.superAdmin === true}, clubs: ${Object.keys(claims.orgs ?? {}).join(", ") || "none"})`);

  // 2. Audit before the target disappears. auditLogs live at org level, so the
  //    entry outlives the member it describes.
  await org.collection("auditLogs").add({
    actorUid: user.uid,
    action: "member.detach",
    targetPath: memberRef.path,
    detail: `${member?.roadName ?? "?"} (${member?.displayName ?? "?"}) No. ${member?.memberNumber ?? "?"} detached to operator-only`,
    at: FieldValue.serverTimestamp(),
  });

  // 3. Everything keyed to the member.
  for (const collection of ["awardedPatches", "activities"] as const) {
    const owned = await org.collection(collection).where("memberId", "==", memberId).get();
    await Promise.all(owned.docs.map((d) => d.ref.delete()));
  }
  await org.collection("cutLayouts").doc(memberId).delete();

  // 4. Do not leave dangling sponsor pointers on the people they brought in.
  await Promise.all(
    sponsored.docs.map((d) => d.ref.update({ sponsorMemberId: FieldValue.delete() })),
  );

  // 5. The member doc and its subcollections (notes, serviceRecord, assets).
  if (memberSnap.exists) {
    await db.recursiveDelete(memberRef);
    await org.update({ memberCount: FieldValue.increment(-1) });
  }
  console.log("  ✓ member record and attachments removed");

  console.log("\n──────────────────────────────────────────────────────────────");
  console.log("DETACHED.\n");
  console.log(`${MEMBER_EMAIL} is no longer on the roster of "${ORG_ID}" and has no character profile there.`);
  console.log("Portal access is unchanged: the super admin claim still grants admin on this club.");
  console.log("Sessions were revoked, so sign in again to pick up the new claim.");
  console.log("──────────────────────────────────────────────────────────────");
}

detach()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("detach-member failed:", e);
    process.exit(1);
  });
