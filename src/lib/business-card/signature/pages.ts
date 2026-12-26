/**
 * Facebook→「みほん工房の日々」, YouTube：みほんチャンネル: what a page there is called.
 * It is nobody's title, and no place for it on the card says what it is.
 */
import { servicesIn } from '../lines/handles';
import type { Row } from './sections';

/** What stands between the service and the name of the page there. A bar or a slash separates two things. */
const LEADS_ON = /^[\s:：→⇒➔▶►「『“"（(]*$/u;

export function takePages(rows: readonly Row[]) {
  const all = rows.flatMap(({ items }) => items);
  for (const { line, items } of rows)
    items.forEach((item, i) => {
      const label = items[i - 1];
      if (label?.kind !== 'label' || !servicesIn(label.text).length) return;
      const between = line.words.slice(label.last + 1, item.first).map(({ text }) => text);
      const isSomebody = !!(item.hints?.family || item.hints?.given);
      if (!/^(?:unknown|company|title|dept|rest|name|kana)$/.test(item.kind) || isSomebody) return;
      if (!LEADS_ON.test(between.join(''))) return;
      // a page that is called like a firm, and no other firm around: they will be the same
      const hasOther = all.some(
        (other) => other !== item && other.kind === 'company' && !other.isMaybe
      );
      if (item.kind !== 'company' || hasOther)
        Object.assign(item, { kind: 'notice', isMaybe: undefined });
    });
}
