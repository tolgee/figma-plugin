import { describe, expect, it, vi } from "vitest";
import type { CopyPreflight } from "$ui/lib/api/copyPreflight";
import { createMemoryGuard } from "../memoryGuard.svelte";

const big: CopyPreflight = { textCount: 35000, layerCount: 113000, existingCopies: 3, copyNames: [] };
const small: CopyPreflight = { textCount: 10, layerCount: 100, existingCopies: 0, copyNames: [] };

describe("createMemoryGuard", () => {
  it("refuses a second start while the first preflight runs (double click)", async () => {
    // Review #108: the start button stayed enabled during the ~1 s preflight,
    // so a second click started a second copy run.
    let release: (v: CopyPreflight) => void = () => {};
    const preflight = vi.fn(
      () =>
        new Promise<CopyPreflight>((r) => {
          release = r;
        }),
    );
    const guard = createMemoryGuard({ recreate: false, preflight });

    const first = guard.passes();
    expect(guard.checking).toBe(true);
    expect(await guard.passes()).toBe(false);
    release(small);
    expect(await first).toBe(true);
    expect(guard.checking).toBe(false);
    expect(preflight).toHaveBeenCalledTimes(1);
  });

  it("shows the dialog for a big page, then lets exactly one run through after confirming", async () => {
    const preflight = vi.fn(async () => big);
    const guard = createMemoryGuard({ recreate: false, preflight });

    expect(await guard.passes()).toBe(false);
    expect(guard.warning).toContain("Keep only the copies you need");

    guard.accept();
    expect(guard.warning).toBeNull();
    expect(await guard.passes()).toBe(true);
    // The acceptance is used up — the next start asks again.
    expect(await guard.passes()).toBe(false);
  });

  it("closes the dialog on cancel without starting anything", async () => {
    const guard = createMemoryGuard({ recreate: true, preflight: async () => big });
    expect(await guard.passes("src")).toBe(false);
    guard.dismiss();
    expect(guard.warning).toBeNull();
  });

  it("never blocks a copy when the preflight fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const guard = createMemoryGuard({
      recreate: false,
      preflight: async () => {
        throw new Error("timeout");
      },
    });
    expect(await guard.passes()).toBe(true);
    expect(guard.checking).toBe(false);
    warn.mockRestore();
  });
});
