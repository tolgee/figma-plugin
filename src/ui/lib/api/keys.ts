import type { TolgeeClient } from "$ui/lib/api/client";
import type { NodeInfo } from "$shared/types";
import { inferPluralCount } from "$shared/interpolate";

/**
 * Search result entry returned by `searchKeys`.
 *
 * Mirrors the subset of `KeySearchSearchResultModel` from the generated
 * OpenAPI schema that the UI cares about.
 */
export type KeySearchResult = {
  id: number;
  name: string;
  namespace: string | null;
  description?: string;
  translation?: string;
  baseTranslation?: string;
  plural?: boolean;
};

/**
 * Calls `GET /v2/projects/keys/search` and normalizes the response into a
 * lightweight list of result entries.
 *
 * Returns no keys (and `pageFull: false`) when:
 *   - `query` is empty/whitespace-only
 *   - the request fails (callers shouldn't crash on search errors)
 */
export async function searchKeysPage(
  client: TolgeeClient,
  query: string,
  languageTag: string | undefined,
  size = 20,
  branch?: string,
): Promise<{ keys: KeySearchResult[]; pageFull: boolean }> {
  const trimmed = query.trim();
  if (!trimmed) return { keys: [], pageFull: false };

  const { data, error } = await client.GET("/v2/projects/keys/search", {
    params: {
      query: {
        search: trimmed,
        size,
        languageTag,
        // Scope the search to the configured branch (branching projects only) —
        // otherwise a key that lives on the working branch wouldn't be found,
        // and a default-branch key would wrongly match. Omitted when empty.
        branch: branch || undefined,
      },
    },
  });

  if (error || !data) return { keys: [], pageFull: false };

  const raw = data._embedded?.keys ?? [];
  // The search endpoint also returns RECENTLY DELETED keys (they carry
  // `deletedAt`). Drop them, or callers (auto-connect, Connect) would match and
  // link to a key that no longer exists.
  const keys = raw.filter((k) => !k.deletedAt);
  return {
    // Counted BEFORE dropping deleted keys: a full page with one deleted key
    // is still full — more matches may sit past it (review #108).
    pageFull: raw.length >= size,
    keys: keys.map((k) => ({
    id: k.id,
    name: k.name,
    namespace: k.namespace ?? null,
    description: k.description,
    translation: k.translation,
    baseTranslation: k.baseTranslation,
    plural: k.plural,
    })),
  };
}

/** {@link searchKeysPage} without the page-full flag. */
export async function searchKeys(
  client: TolgeeClient,
  query: string,
  languageTag: string | undefined,
  size = 20,
  branch?: string,
): Promise<KeySearchResult[]> {
  return (await searchKeysPage(client, query, languageTag, size, branch)).keys;
}

/**
 * Builds the node data to persist when connecting a node to search result `r`.
 *
 * Mirrors the legacy plugin's connect behaviour: the node adopts the key's
 * TRANSLATION, so the canvas layer immediately reflects the Tolgee value. For a
 * plural, it stores the sample COUNT (a number, as the original persisted) so
 * the key renders and its manual edits are detected; the count is inferred from
 * the layer's current text so the layer keeps the plural form it already shows
 * (the original stored the arg NAME here, which was a latent bug). Falls back to
 * the node's own text / "1" when nothing better is available.
 */
export function connectInfoFromKey(
  r: KeySearchResult,
  node: Pick<NodeInfo, "characters" | "isPlural" | "pluralParamValue">,
  language: string,
): Partial<NodeInfo> {
  const isPlural = r.plural ?? node.isPlural ?? false;
  const icu = r.translation ?? r.baseTranslation ?? "";
  return {
    key: r.name,
    // "" (not undefined) for a no-namespace key — undefined is dropped by the
    // bus's JSON round-trip, leaving the node's old namespace behind.
    ns: r.namespace ?? "",
    translation: r.translation ?? node.characters ?? "",
    isPlural,
    pluralParamValue: isPlural
      ? (inferPluralCount(icu, node.characters ?? "", language) ??
        (node.pluralParamValue && /^\d+$/.test(node.pluralParamValue)
          ? node.pluralParamValue
          : "1"))
      : undefined,
    connected: true,
  };
}
