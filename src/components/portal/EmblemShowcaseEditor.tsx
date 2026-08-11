"use client";

import { useState, useTransition } from "react";
import { Award, Check, Loader2, RotateCcw, Save, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveEmblemShowcase } from "@/actions/character";
import { CHARACTER_SHOWCASE_SLOTS } from "@/lib/constants";

const SLOTS = CHARACTER_SHOWCASE_SLOTS;

/**
 * Choose which earned awards sit in the diamond rail beside the character.
 *
 * The rail has always shown the member's rarest four. That is a reasonable
 * guess and a bad rule: rarity is not pride. Someone who wants their first
 * heist showing over a legendary they think is boring had no way to say so, and
 * the only workaround was to not earn things.
 *
 * Selection is ORDERED, and the order is the order you click. The slots run top
 * to bottom down the art, so "which four" and "in what order" are one question,
 * and a picker that sorted them for you would answer half of it wrong.
 *
 * Only earned awards are offered, and the action re-checks that server-side.
 * The rail's whole meaning is that those four were earned.
 */

export interface ShowcaseOption {
  patchId: string;
  name: string;
  /** Uploaded artwork, if the club has any — otherwise the fallback glyph. */
  artUrl?: string | null;
  /** "Emblem" or "Patch", so the two kinds are told apart at a glance. */
  kindLabel: string;
}

export function EmblemShowcaseEditor({
  orgId,
  memberId,
  options,
  initialSelection,
  isSelf,
}: {
  orgId: string;
  memberId: string;
  options: ShowcaseOption[];
  initialSelection: string[];
  isSelf: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [selection, setSelection] = useState<string[]>(initialSelection);
  // What the server holds, so Cancel restores it and Save knows it has work.
  const [saved, setSaved] = useState<string[]>(initialSelection);

  const byId = new Map(options.map((o) => [o.patchId, o]));
  const dirty =
    selection.length !== saved.length ||
    selection.some((id, i) => id !== saved[i]);

  function toggle(patchId: string) {
    setSelection((current) => {
      if (current.includes(patchId)) return current.filter((id) => id !== patchId);
      if (current.length >= SLOTS) {
        toast.info(`Only ${SLOTS} slots. Remove one first`);
        return current;
      }
      return [...current, patchId];
    });
  }

  function persist(next: string[]) {
    startTransition(async () => {
      const result = await saveEmblemShowcase({ orgId, memberId, patchIds: next });
      if (!result.ok) {
        toast.error(result.error ?? "Could not save the showcase");
        return;
      }
      setSaved(next);
      setSelection(next);
      setEditing(false);
      toast.success(
        next.length ? "Showcase saved" : "Back to the automatic pick",
      );
    });
  }

  if (options.length === 0) {
    // Not an error state. Nothing has been earned yet, so there is nothing to
    // arrange, and the rail is empty on the stage above for the same reason.
    return (
      <p className="text-xs text-muted-foreground">
        {isSelf ? "You have" : "This member has"} no emblems or patches yet, so
        the rail beside the character is empty. Log activities and an officer
        approves them; awards land here as they are earned.
      </p>
    );
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Sparkles className="size-4" aria-hidden />
          Choose emblems
        </Button>
        <span className="text-xs text-muted-foreground">
          {saved.length
            ? `${saved.length} of ${SLOTS} chosen`
            : `Automatic: the rarest ${SLOTS}`}
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--border-subtle,var(--border))] bg-[var(--background-panel,var(--card))] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide uppercase">
          Side rail
        </h3>
        <p className="text-xs text-muted-foreground">
          Click to add. Click again to remove. Order is the order you pick.
        </p>
      </div>

      {/* The four slots, in stage order, so the preview matches the art. */}
      <ol className="mt-3 flex flex-wrap gap-2">
        {Array.from({ length: SLOTS }, (_, i) => {
          const id = selection[i];
          const option = id ? byId.get(id) : undefined;
          return (
            <li
              key={i}
              className={`flex min-w-40 flex-1 items-center gap-2 rounded-md border px-2 py-1.5 ${
                option
                  ? "border-primary/50"
                  : "border-dashed border-[var(--border-subtle,var(--border))]"
              }`}
            >
              <span className="font-stat w-4 text-xs text-muted-foreground">
                {i + 1}
              </span>
              {option ? (
                <>
                  <Thumb option={option} />
                  <span className="flex-1 truncate text-xs">{option.name}</span>
                  <button
                    type="button"
                    onClick={() => toggle(option.patchId)}
                    aria-label={`Remove ${option.name} from slot ${i + 1}`}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">Empty</span>
              )}
            </li>
          );
        })}
      </ol>

      <ul className="mt-4 grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
        {options.map((option) => {
          const index = selection.indexOf(option.patchId);
          const chosen = index >= 0;
          return (
            <li key={option.patchId}>
              <button
                type="button"
                onClick={() => toggle(option.patchId)}
                aria-pressed={chosen}
                className={`flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                  chosen
                    ? "border-primary/60 bg-primary/10"
                    : "border-[var(--border-subtle,var(--border))] hover:border-primary/40"
                }`}
              >
                <Thumb option={option} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs">{option.name}</span>
                  <span className="block text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                    {option.kindLabel}
                  </span>
                </span>
                {chosen && (
                  <span className="font-stat flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[0.65rem] text-primary-foreground">
                    {index + 1}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={pending || !dirty} onClick={() => persist(selection)}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Save className="size-4" aria-hidden />
          )}
          Save showcase
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            setSelection(saved);
            setEditing(false);
          }}
        >
          <X className="size-4" aria-hidden />
          Cancel
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending || saved.length === 0}
          onClick={() => persist([])}
          title={`Back to the automatic pick: the rarest ${SLOTS}`}
        >
          <RotateCcw className="size-4" aria-hidden />
          Automatic
        </Button>
        {selection.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Check className="size-3.5" aria-hidden />
            {selection.length} of {SLOTS}
          </span>
        )}
      </div>
    </div>
  );
}

/** The award's artwork, or the neutral glyph every surface falls back to. */
function Thumb({ option }: { option: ShowcaseOption }) {
  if (option.artUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- streamed by the art route, already sized
      <img
        src={option.artUrl}
        alt=""
        aria-hidden
        className="size-7 shrink-0 object-contain"
      />
    );
  }
  return <Award className="size-7 shrink-0 p-1 text-muted-foreground" aria-hidden />;
}
