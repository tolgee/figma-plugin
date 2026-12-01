import type { CopyPreflight } from "$ui/lib/api/copyPreflight";
import { copyMemoryWarning } from "$ui/lib/logic/copyGuard";

/**
 * The "Large file" check before Create copy / Recreate copy, shared by both
 * screens (review #108: the two copies had drifted into near-duplicates).
 *
 * It also owns the "already starting" state. The preflight takes about a
 * second on a big page, and the action's own busy state only begins after
 * it — a second click in that window used to start a second copy run. While
 * `checking` is true, `passes` refuses, and the screens disable their button.
 */
export function createMemoryGuard(opts: {
  /** Recreate leaves the copy being replaced out of the count. */
  recreate: boolean;
  preflight: (sourcePageId?: string) => Promise<CopyPreflight>;
  /** The copy page being recreated, when `recreate`. */
  currentPageName?: () => string | undefined;
}) {
  let warning = $state<string | null>(null);
  let checking = $state(false);
  let accepted = false;

  return {
    /** The dialog text, or `null` when no dialog is up. */
    get warning(): string | null {
      return warning;
    },
    /** A preflight is running — the start button must be disabled. */
    get checking(): boolean {
      return checking;
    },
    /**
     * `true` = go ahead. `false` = don't start: a check is already running
     * (double click), or the dialog is now up. A failed preflight lets the
     * action proceed — the guard must never block a copy by itself.
     */
    async passes(sourcePageId?: string): Promise<boolean> {
      if (checking) return false;
      if (accepted) {
        accepted = false;
        return true;
      }
      checking = true;
      try {
        const size = await opts.preflight(sourcePageId);
        const text = copyMemoryWarning({
          ...size,
          recreate: opts.recreate,
          currentPageName: opts.currentPageName?.(),
        });
        if (!text) return true;
        warning = text;
        return false;
      } catch (e) {
        console.warn("[tolgee] copy preflight skipped:", e);
        return true;
      } finally {
        checking = false;
      }
    },
    /** The user chose to continue: the next `passes` lets the action through. */
    accept(): void {
      warning = null;
      accepted = true;
    },
    dismiss(): void {
      warning = null;
    },
  };
}

export type MemoryGuard = ReturnType<typeof createMemoryGuard>;
