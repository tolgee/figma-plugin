import { describe, expect, it } from "vitest";
import { autoConnectConfirmHint, autoConnectSkipHint, withCurrentTexts } from "../autoConnectHint";

describe("autoConnectSkipHint", () => {
  it("connects a single match, so there is no hint", () => {
    expect(
      autoConnectSkipHint({ candidateNamespaces: [""], matchCount: 1, truncated: false }),
    ).toBeNull();
  });

  it("does not trust a single match when the search was incomplete", () => {
    expect(
      autoConnectSkipHint({ candidateNamespaces: [""], matchCount: 1, truncated: true }),
    ).toBe("Couldn't check every similar key — open Connect to search for it.");
  });

  it("names the other namespace when the exact match lives only there", () => {
    // Zuzka's case: a text without a namespace, its key in "cron-jobs".
    const hint = autoConnectSkipHint({
      candidateNamespaces: ["cron-jobs"],
      matchCount: 0,
      truncated: false,
    });
    expect(hint).toBe(
      "Exact match only in namespace “cron-jobs”. Run Auto-connect “in any namespace”, or connect it manually.",
    );
  });

  it("shows the default namespace as <none> and caps the list", () => {
    const hint = autoConnectSkipHint({
      candidateNamespaces: [null, "a", "b", "a"],
      matchCount: 0,
      truncated: false,
    });
    expect(hint).toContain("namespaces “<none>”, “a” and 1 more.");
  });

  it("says there is no match only when no namespace has one", () => {
    expect(
      autoConnectSkipHint({ candidateNamespaces: [], matchCount: 0, truncated: false }),
    ).toBe("No exact match in Tolgee — create the key or connect it manually.");
  });

  it("admits an incomplete search instead of claiming no match", () => {
    expect(
      autoConnectSkipHint({ candidateNamespaces: [], matchCount: 0, truncated: true }),
    ).toBe("Couldn't check every similar key — open Connect to search for it.");
  });

  it("asks to pick when several keys match", () => {
    expect(
      autoConnectSkipHint({ candidateNamespaces: ["a", "b"], matchCount: 2, truncated: false }),
    ).toBe("Several keys match this text exactly — open Connect to pick one.");
  });
});

describe("autoConnectConfirmHint", () => {
  it("connects when Tolgee still has the matched text", () => {
    expect(
      autoConnectConfirmHint({
        text: "Save",
        keyName: "btn.save",
        missing: false,
        currentTexts: { cs: "Uložit", en: "Save" },
      }),
    ).toBeNull();
  });

  it("refuses a key whose text was edited after the index loaded", () => {
    // Review #108: the minutes-old index still had "Save"; Tolgee now says
    // "Save changes" — connecting would rewrite the layer's text.
    expect(
      autoConnectConfirmHint({
        text: "Save",
        keyName: "btn.save",
        missing: false,
        currentTexts: { en: "Save changes" },
      }),
    ).toBe("This key's text changed in Tolgee — open Connect to check it.");
  });

  it("reports a deleted key", () => {
    expect(
      autoConnectConfirmHint({ text: "Save", keyName: "btn.save", missing: true, currentTexts: undefined }),
    ).toBe("This key was deleted in Tolgee — create it again or connect it manually.");
  });

  it("keeps a match on the key name, and connects when the texts are unknown", () => {
    expect(
      autoConnectConfirmHint({ text: "btn.save", keyName: "btn.save", missing: false, currentTexts: { en: "Save" } }),
    ).toBeNull();
    expect(
      autoConnectConfirmHint({ text: "Save", keyName: "btn.save", missing: false, currentTexts: undefined }),
    ).toBeNull();
  });
});

describe("withCurrentTexts", () => {
  const cached = { id: 1, name: "greeting", namespace: null, translation: "Hallo alt", baseTranslation: "Hello" };

  it("replaces the cached design-language text with the one Tolgee holds now", () => {
    // The layer matched through the base text; the German text was edited
    // since the index loaded — the stored translation must be the new one.
    const r = withCurrentTexts(cached, { de: "Hallo neu", en: "Hello" }, "de", "en");
    expect(r.translation).toBe("Hallo neu");
    expect(r.baseTranslation).toBe("Hello");
    expect(r.name).toBe("greeting");
  });

  it("a translation removed in Tolgee is no longer stored", () => {
    expect(withCurrentTexts(cached, { de: undefined, en: "Hello" }, "de", "en").translation).toBeUndefined();
  });

  it("keeps the cached texts when the check has no record for the key", () => {
    expect(withCurrentTexts(cached, undefined, "de", "en")).toBe(cached);
  });
});
