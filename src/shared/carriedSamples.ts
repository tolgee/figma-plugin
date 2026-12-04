import { getTolgeeFormat } from "$shared/tolgeeFormat";
import type { NodeInfo } from "$shared/types";

/** A copy text's sample ICU values (`{name}` → "John", plural count). */
export type SampleValues = { paramsValues?: Record<string, string>; pluralParamValue?: string };

/** The plural variable's name, or null for a non-plural string. */
export function pluralNameOf(node: Pick<NodeInfo, "isPlural" | "translation">): string | null {
  if (!node.isPlural) return null;
  return getTolgeeFormat(node.translation ?? "", true, false).parameter ?? "value";
}

/**
 * A fresh clone's node with the sample values carried over from the copy it
 * replaces — shared by Recreate (UI) and Update changed (main), so both carry
 * the same way. A count the ORIGINAL plugin stored lives only in
 * `pluralParamValue`, while the clone may hold the source's count in
 * `paramsValues` — which `sampleFields` / rendering read FIRST, so the
 * source's "1" would beat the copy's "3". The carried count is written into
 * both (review #108).
 */
export function mergeCarriedSamples<T extends NodeInfo>(node: T, carried: SampleValues): T {
  const merged: T = { ...node };
  if (carried.paramsValues !== undefined) merged.paramsValues = carried.paramsValues;
  if (carried.pluralParamValue !== undefined) merged.pluralParamValue = carried.pluralParamValue;
  const pluralName = pluralNameOf(merged);
  if (pluralName && carried.pluralParamValue && carried.paramsValues?.[pluralName] === undefined) {
    merged.paramsValues = { ...(merged.paramsValues ?? {}), [pluralName]: carried.pluralParamValue };
  }
  return merged;
}
