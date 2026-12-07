import type { KeySearchResult } from "$ui/lib/api/keys";
import { sameFormattedText } from "$ui/lib/logic/keySearchRank";

/**
 * Why "Auto-connect by exact match" left a string unconnected — the hint
 * shown next to it in the result dialog.
 *
 * In "same namespace" scope an exact match that lives only in ANOTHER
 * namespace is filtered out. Saying "No exact match in Tolgee" then was
 * false (Connect, which searches every namespace, finds it right away), so
 * that case names the namespace and the way to connect it instead.
 */
export function autoConnectSkipHint(input: {
  /** Exact matches in ANY namespace (before the scope filter). */
  candidateNamespaces: (string | null | undefined)[];
  /** Exact matches left after the scope filter. */
  matchCount: number;
  /** The fuzzy fallback page was full, so the search may have missed keys. */
  truncated: boolean;
}): string | null {
  if (input.matchCount === 1) {
    // One exact match on an incomplete fuzzy page: there may be another one
    // past it, so it isn't connected (review #108).
    return input.truncated
      ? "Couldn't check every similar key — open Connect to search for it."
      : null;
  }
  if (input.matchCount > 1) {
    return "Several keys match this text exactly — open Connect to pick one.";
  }
  const elsewhere = [...new Set(input.candidateNamespaces.map((ns) => ns || "<none>"))];
  if (elsewhere.length > 0) {
    const shown = elsewhere.slice(0, 2).map((ns) => `“${ns}”`).join(", ");
    const more = elsewhere.length > 2 ? ` and ${elsewhere.length - 2} more` : "";
    const label = elsewhere.length === 1 ? "namespace" : "namespaces";
    return `Exact match only in ${label} ${shown}${more}. Run Auto-connect “in any namespace”, or connect it manually.`;
  }
  if (input.truncated) {
    return "Couldn't check every similar key — open Connect to search for it.";
  }
  return "No exact match in Tolgee — create the key or connect it manually.";
}

/**
 * Re-check of one auto-connect match against what Tolgee says RIGHT NOW (the
 * `keys/info` answer), before anything is written. `null` = connect it.
 * The index the match came from can be minutes old: the key may have been
 * deleted, or its text edited, since (review #108).
 */
export function autoConnectConfirmHint(input: {
  /** The layer's text. */
  text: string;
  keyName: string;
  /** The key no longer exists. */
  missing: boolean;
  /** Its current texts per checked language; `undefined` = not known. */
  currentTexts: Record<string, string | undefined> | undefined;
}): string | null {
  if (input.missing) {
    return "This key was deleted in Tolgee — create it again or connect it manually.";
  }
  const current = input.currentTexts;
  if (!current) return null;
  // The index also matches a text equal to the key NAME — still valid.
  if (sameFormattedText(input.text, input.keyName)) return null;
  if (Object.values(current).some((t) => sameFormattedText(input.text, t))) return null;
  return "This key's text changed in Tolgee — open Connect to check it.";
}

/**
 * A confirmed auto-connect match with the texts Tolgee holds NOW (from the
 * same `keys/info` check), not the cached index's. The layer can match the
 * key through its base text while the design-language translation was edited
 * since the index loaded — connecting would otherwise store that old text and
 * a later Push would offer to write it back (review #108). Without a record
 * for the key, the cached texts stay.
 */
export function withCurrentTexts(
  r: KeySearchResult,
  current: Record<string, string | undefined> | undefined,
  language: string,
  baseLanguage: string | undefined,
): KeySearchResult {
  if (!current) return r;
  return {
    ...r,
    translation: current[language],
    baseTranslation: baseLanguage ? current[baseLanguage] : r.baseTranslation,
  };
}
