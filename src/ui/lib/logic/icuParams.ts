import IntlMessageFormat from "intl-messageformat";
import type { NodeInfo } from "$shared/types";

/**
 * Named ICU parameter names in a string, e.g. `"Hi {name}"` → `["name"]`.
 *
 * Skips the `#` plural placeholder, positional/numeric args, and ICU STRUCTURE
 * selectors (`{count, plural, …}` / `{x, select, …}`) — those aren't a value
 * the user fills, and for plurals the "Plural" badge already conveys them.
 */
export function extractParamNames(text: string): string[] {
  const re = /\{(\w+)((?:,[^}]*)?)\}/g;
  const names: string[] = [];
  for (const match of text.matchAll(re)) {
    const name = match[1];
    const tail = match[2] ?? "";
    if (!name || name === "#" || /^\d+$/.test(name)) continue;
    if (/^,\s*(plural|select|selectordinal)\b/.test(tail)) continue;
    names.push(name);
  }
  return names;
}

// Inline formatting tags Tolgee supports (mirrors the editor's allow-list), so
// stray `a < b` text isn't mistaken for markup.
const MARKUP_RE = /<\/?(?:b|strong|i|em|u|br)\b[^>]*>/i;

/**
 * Whether a node's translation is "rich" — it carries fillable ICU parameters
 * (`{name}`) OR inline markup (`<b>`, `<i>`, …). Such strings aren't plain text
 * and shouldn't be edited raw, so the list flags them with a "Format" badge
 * (alongside the separate "Plural" one). Reads the stored ICU `translation`;
 * `characters` (the rendered canvas text) has values/formatting applied, so it
 * doesn't carry the source `{…}` / tags.
 */
export function hasRichFormat(node: NodeInfo): boolean {
  const src = node.translation ?? "";
  return extractParamNames(src).length > 0 || MARKUP_RE.test(src);
}

// ICU element kinds (`@formatjs/icu-messageformat-parser` TYPE).
const ARGUMENT = 1;
const NUMBER = 2;
const DATE = 3;
const TIME = 4;
const SELECT = 5;
const PLURAL = 6; // also selectordinal
const TAG = 8;
type IcuElement = {
  type: number;
  value?: string;
  options?: Record<string, { value: IcuElement[] }>;
  children?: IcuElement[];
};

/**
 * Parameter names of a plural/select text, read from the PARSED message so a
 * `{param}` inside any variant counts. The quick regex (`extractParamNames`,
 * kept for the per-row list badges) loses one that sits only in the FIRST
 * variant — `one {{name} liked this} other {# people}` (review #108) — and
 * mistakes select variant text (`male {he}`) for parameters. `selectors`
 * also lists the plural/select variable itself, first. `null` for a text
 * without plural/select, or one the parser rejects: callers use their regex.
 * For single texts in editors only — parsing is too slow for whole lists.
 */
export function icuParamNames(text: string, selectors: boolean): string[] | null {
  if (!/\b(plural|select|selectordinal)\b/.test(text)) return null;
  let ast: IcuElement[];
  try {
    ast = new IntlMessageFormat(text, "en", undefined, { ignoreTag: true }).getAst() as IcuElement[];
  } catch {
    return null;
  }
  const names: string[] = [];
  const add = (name: string | undefined): void => {
    if (name && !/^\d+$/.test(name) && !names.includes(name)) names.push(name);
  };
  const walk = (elements: IcuElement[]): void => {
    for (const el of elements) {
      if ([ARGUMENT, NUMBER, DATE, TIME].includes(el.type)) {
        add(el.value);
      } else if (el.type === SELECT || el.type === PLURAL) {
        if (selectors) add(el.value);
        for (const option of Object.values(el.options ?? {})) walk(option.value);
      } else if (el.type === TAG) {
        walk(el.children ?? []);
      }
    }
  };
  walk(ast);
  return names;
}
