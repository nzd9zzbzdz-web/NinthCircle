import { z } from "zod";
import { CHARACTER_POSE_LIMITS, CHARACTER_SHOWCASE_SLOTS } from "@/lib/constants";
import type { CharacterPose } from "@/lib/types";

const L = CHARACTER_POSE_LIMITS;

// Finite numbers only — the client sends values derived from pointer maths, and
// a NaN sneaking into Firestore would render the figure nowhere at all.
export const characterPoseSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  scale: z.number().finite(),
});

export const saveCharacterPoseSchema = z.object({
  orgId: z.string().min(1),
  memberId: z.string().min(1),
  pose: characterPoseSchema.nullable(),
});

/**
 * The side rail's contents. `patchIds: []` clears the choice and hands the rail
 * back to the automatic pick, which is why an empty array is valid rather than
 * a reason to reject.
 *
 * Duplicates are refused instead of silently deduped: two of the same emblem is
 * a client bug, and quietly saving three slots when the member asked for four
 * hides it behind a success toast.
 */
export const saveEmblemShowcaseSchema = z.object({
  orgId: z.string().min(1),
  memberId: z.string().min(1),
  patchIds: z
    .array(z.string().min(1))
    .max(CHARACTER_SHOWCASE_SLOTS, `Pick at most ${CHARACTER_SHOWCASE_SLOTS}`)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate emblem"),
});

/** Keep a pose inside the editable frame; overshoot lands at the edge. */
export function clampPose(pose: CharacterPose): CharacterPose {
  const clamp = (n: number, { min, max }: { min: number; max: number }) =>
    Math.min(max, Math.max(min, Math.round(n * 10) / 10));
  return {
    x: clamp(pose.x, L.x),
    y: clamp(pose.y, L.y),
    scale: clamp(pose.scale, L.scale),
  };
}
