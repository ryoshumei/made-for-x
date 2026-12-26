import type { Role } from '../fonts/faces';
import { QR_SIZE } from '../qr';
import { isJapanese, type Char } from '../text';
import { PT } from '../typeset';
import type { Field, StyleId } from '../types';
import { trimmed } from './breaks';
import { CONTACT, NAME_LEADING, Sheet, rise } from './sheet';

export interface Style {
  /** Stands upright: 55 x 91 instead of 91 x 55. */
  upright?: boolean;
  /** Its field of colour ends at the same height on both sides. */
  matches?: boolean;
  /** Typefaces, where a line isn't set in the small text face. */
  roles: (latin: boolean) => Partial<Record<Field, Role>>;
  draw(sheet: Sheet): void;
}

/** 余白: two sizes of type and nothing else. The empty space is the design. */
const yohaku: Style = {
  roles: () => ({ name: 'medium' }),
  draw(s) {
    const { shared, tight } = s.step;
    const [left, right] = [6.6, 84.4];
    const [top, bottom] = tight ? [5, 51] : [7, 48];
    const free = s.qr ? right - QR_SIZE - 4 : right;
    s.code(right - QR_SIZE, top);
    const company = s.stack(s.rows('company', { max: free - left }), left, { top });
    const contact = s.contact(CONTACT, shared ? right - left : 43);
    const tracking = 0.07;
    if (!shared) {
      // the last contact line and the name share a baseline
      const x = right - Sheet.widest(contact);
      s.stack(contact, x, { bottom });
      const id = s.identity(15, { tracking, ink: s.accent, max: x - 4.6 - left });
      id.draw(left, bottom);
      // with the contacts below it the name has the whole width
      if (id.name.length > 1 || id.name[0]?.size < 13) s.cramp(1);
      return;
    }
    const block = s.stack(contact, left, { bottom });
    const id = s.identity(tight ? 13 : 15, { tracking, ink: s.accent, max: free - left });
    const air = block.top - company.bottom - id.height;
    id.draw(left, company.bottom + Math.max(air * 0.52, 1.6) + id.height);
  },
};

/** 縦書き: read from the right, company, role, reading and name. Mail and links lie flat to be readable. */
const tate: Style = {
  upright: true,
  roles: (latin) => ({ name: latin ? 'roman' : 'mincho' }),
  draw(s) {
    const { shared, tight, size } = s.step;
    const [left, right] = [5.8, 49.2];
    const bottom = tight ? 85.6 : 84.2;
    const contact = s.contact(CONTACT, right - left);
    const block = s.stack(contact, left, { bottom });
    if (s.latin) {
      s.code(right - QR_SIZE, 6.6);
      const top = s.qr ? 24.6 : 11;
      const name = s.nameRows(19, { ink: s.accent, max: right - left });
      let y = s.stack(name, left, { top }, (name[0]?.size ?? 0) * PT * NAME_LEADING).bottom;
      const role = s.role({ max: right - left });
      // more room below the name, whose letters reach further down
      const below = tight ? 3.2 : 4.2;
      if (role.length) y = s.stack(role, left, { top: y + below }).bottom;
      const company = s.rows('company', { ink: s.accent, max: right - left });
      s.stack(company, left, { top: y + (role.length ? (tight ? 2.2 : 3.4) : below) });
      return;
    }
    const end = block.top - (tight ? 3 : 4.2); // where the columns must stop
    s.code(left, 6.8);
    const top = 6.8;
    // the columns step down from right to left, as on a traditional card, if there is room
    const step = shared ? [0, 3.6] : [10.4, 9.6];
    const high = Math.min(end - top, shared ? Infinity : 50);
    const company = s.columns('company', {
      size: size + 1,
      ink: s.accent,
      tracking: 0.14,
      max: high,
    });
    const start = top + step[1];
    const type = { ink: s.accent, tracking: 0.2, gap: 0.46 };
    const name = s.nameColumns(22, { ...type, max: end - start });
    // the reading stands on the name's right, as furigana do
    const yomi = s.furigana(name, type, { tracking: 0.16 }, [top - start, end - start]);
    const beside = yomi.rows.length ? 1 + Sheet.across(yomi.rows) : 0;

    let x = s.hang(company, right, top);
    const role = s.roleColumns({ tracking: 0.12, max: high - step[0] });
    const most = shared ? right : beside ? 41.4 : 39.2;
    x = s.hang(role, Math.min(company.length ? x - 3 : right, most), top + step[0]);
    const edge = Math.min((s.width + Sheet.across(name)) / 2, x - 2.6 - beside);
    s.hang(name, edge, start);
    s.hang(yomi.rows, edge + beside, start + yomi.y, true);
  },
};

/** 大きな名前: the name is the picture. Tight, from the left edge, as large as the card allows. */
const dai: Style = {
  roles: () => ({ name: 'black', company: 'bold' }),
  draw(s) {
    const { name } = s.words;
    const { shared, tight } = s.step;
    const margin = 5.4;
    const top = 6;
    const right = s.qr ? s.width - margin - QR_SIZE - 4 : s.width - margin;
    s.code(s.width - margin - QR_SIZE, top);
    const both = right - margin - (s.qr ? 2.8 : 4.6); // what the two blocks have between them
    const head = (max: number) => [
      ...s.rows('company', { max }),
      ...s.role({ max }),
      ...(name ? [] : s.rows('yomi', { max })),
    ];
    const left = [...head(Infinity), ...s.rows('yomi')]; // everything the left side has to say
    const contact = s.contact(CONTACT, Math.max(s.qr ? 38.4 : 47, both - Sheet.widest(left)));
    let above = s.qr ? top + QR_SIZE : 0;
    let beside = both - Sheet.widest(contact);
    let last: number;
    if (shared && contact.some((row) => row.isBroken)) {
      // an address that is too long for a column has room across the card
      beside = right - margin;
      const h = s.stack(head(beside), margin, { top });
      const all = s.contact(CONTACT, beside);
      const c = s.stack(all, margin, { first: h.bottom + (tight ? 1.4 : 1.5) * s.pitch });
      above = Math.max(above, c.bottom);
      last = c.bottom;
    } else {
      const work = head(beside);
      const first = top + s.highest(work, contact);
      const c = s.stack(contact, right - Sheet.widest(contact), { first });
      last = work.length ? s.stack(work, margin, { first }).bottom : 0;
      above = Math.max(above, c.bottom, last);
    }
    if (!name) return;

    const [base, floor] = [s.height - margin, s.height - 3.2];
    const wide = s.width - 2 * margin;
    // capitals and kanji may come this close to the lines above, accents a little closer
    const roof = above + (tight ? 3.4 : 4.6);
    // the reading belongs to the name: right above it, and further from the lines over it
    const yomi = s.rows('yomi', { max: beside });
    const near = tight ? 1.6 : 2;
    const under = last ? last + 1.6 * s.pitch : top + s.highest(yomi);
    const inkRoof = Math.max(
      roof - 1.2,
      yomi.length ? under + s.heightOf(yomi) - s.highest(yomi) + near : 0
    );
    const type = { tracking: 0, gap: 0.3, ink: s.accent };
    /** The name on these rows, as large as the width and the height allow. */
    const fit = (parts: (readonly Char[])[]) => {
      const trial = 10;
      const rows = parts.flatMap((part) => s.row('name', { ...type, size: trial }, part));
      const mm = trial * PT;
      const deep = (rows.length - 1) * NAME_LEADING;
      const [up, ink] = [rise(name) + deep, rows[0].up / mm + deep];
      const down = Math.max(0, rows[rows.length - 1].down / mm);
      const tall = Math.min(
        Math.min(30, base - roof) / up,
        (base - inkRoof) / ink,
        (floor - roof) / (up + down),
        (floor - inkRoof) / (ink + down)
      );
      const full = wide / (Sheet.widest(rows) / mm);
      return { parts, size: Math.min(tall, full) / PT, full: full / PT, ink, down };
    };
    // a second row only when it makes the name a good deal larger, and best between two names
    let best = fit([name]);
    if (best.size < 24) {
      const worth = (cut: number, size: number) => size * (name[cut].pause > 1 ? 0.7 : 1);
      let most = best.size * 1.25;
      name.forEach(({ pause }, cut) => {
        if (pause === Infinity) return;
        const two = fit([name.slice(0, cut), name.slice(cut)].map(trimmed));
        if (worth(cut, two.size) > most) [best, most] = [two, worth(cut, two.size)];
      });
    }
    if (best.size < 14) s.bad.add('name');
    const size = Math.max(best.size, 14);
    const mm = size * PT;
    const bottom = Math.min(base, floor - best.down * mm); // letters may dip below the baseline
    const big = s.stack(
      best.parts.flatMap((part) => s.row('name', { ...type, size }, part)),
      margin,
      { bottom },
      mm * NAME_LEADING
    );
    s.stack(yomi, margin, { bottom: bottom - best.ink * mm - near, with: big });
    // the height holds it back: closer contacts let it grow
    if (size < Math.min(60, best.full * 0.97)) s.cramp(1 / size);
  },
};

/** 色の面: colour to the paper's edge. The fine print stays on white, where it prints sharp. */
const men: Style = {
  matches: true,
  roles: () => ({ name: 'bold', company: 'bold', dept: 'bold', title: 'bold', yomi: 'bold' }),
  draw(s) {
    const { shared, tight } = s.step;
    const [left, right] = [6, 85];
    const free = s.qr ? right - QR_SIZE - 4 : right;
    const ink = s.onColour;
    const base = tight ? 51 : 49.4;
    const air = tight ? 3.4 : 4.8;

    // contacts in two columns, or all in one when they share rows
    const second = shared ? [] : s.contact([CONTACT[2]], 50);
    const split = second.length ? free - Sheet.widest(second) : free;
    const first = s.contact(
      shared ? CONTACT : CONTACT.slice(0, 2),
      split - left - (second.length ? 4.4 : 0)
    );
    const [a, b] = first.length ? [first, second] : [second, []];
    const deep = Math.max(s.heightOf(a), s.heightOf(b), s.qr ? QR_SIZE : 0);
    const edge = s.commonEdge ?? Math.min(31.2, base - deep - air);
    s.edge = edge;
    s.band(edge);
    // the other side's edge may leave too little white for the contacts
    const isShort = edge + air + deep > base + 0.01;
    for (const row of isShort ? [...a, ...b] : []) s.bad.add(row.parts[0].field);
    // both columns start on one baseline, whichever has kanji
    const line = edge + air + s.highest(a, b);
    s.stack(a, left, { first: line });
    s.stack(b, split, { first: line });
    s.code(right - QR_SIZE, edge + air);

    // ink creeps into white type: bold and at this size its strokes are 0.2 mm or more, and
    // kanji as dense as 鷹 or 導 make their line a little larger
    const small = (...fields: Field[]) => {
      const size = Math.max(8.75, s.least(ink, ...fields));
      return { size, ink, pitch: size * PT * (tight ? 1.34 : 1.42) };
    };
    const own = small('company');
    const company = s.rows('company', { ...own, max: right - left });
    const id = s.identity(tight ? 14 : shared ? 17 : 19, {
      tracking: 0.08,
      ink,
      small,
      max: right - left,
    });
    // a full block moves closer to the edges before anything gets smaller
    const spare = edge - s.heightOf(company, own.pitch) - id.height;
    const top = tight ? 4.6 : Math.max(5.2, Math.min(spare - 6.3, 6.4));
    const { bottom } = s.stack(company, left, { top }, own.pitch);
    const below = edge - bottom - 2.9 - id.height;
    id.draw(left, edge - (tight ? 3.2 : Math.min(Math.max(below, 3.6), 5.2)));
  },
};

/** 印: for people without a logo, their family name as a seal. */
const inn: Style = {
  roles: () => ({ name: 'mincho', seal: 'seal' }),
  draw(s) {
    const { shared, tight, size } = s.step;
    const [left, right] = [6.2, 84.8];
    const [top, bottom] = tight ? [4.8, 51] : [6.4, 48.6];
    const tile = 14.8;
    const beside = s.words.name ? right - tile - 4 : right;
    seal(s, right - tile, top, tile);
    s.code(right - QR_SIZE, bottom - QR_SIZE);

    const company = s.rows('company', { size: size + 0.5, max: beside - left });
    const head = s.stack(company, left, { top });
    const free = s.qr ? right - QR_SIZE - 4 : right;
    const contact = s.contact(CONTACT, shared ? free - left : Math.min(61, free - left));
    const foot = s.stack(contact, left, { bottom });
    const id = s.identity(tight ? 15 : s.latin ? 20 : 19, {
      tracking: 0.1,
      gap: 0.36,
      max: beside - left,
    });
    const air = foot.top - head.bottom - id.height;
    id.draw(left, head.bottom + air * 0.46 + id.height);
  },
};

/**
 * The letters of a Japanese seal, in mm, by how many it has. White on a colour
 * they need this much: three above each other fill the seal from edge to edge.
 */
export const sealSize = (letters: number): number =>
  letters === 1 ? 10.2 : letters === 2 ? 6.1 : letters === 4 ? 6 : 4.5;

function seal(s: Sheet, x: number, y: number, side: number): void {
  const list = s.words.seal?.map(({ text }) => text) ?? [];
  if (!list.length) return;
  const [cx, cy] = [x + side / 2, y + side / 2];
  const n = list.length;
  s.tile(x, y, side, 1.6);
  if (!isJapanese(list.join(''))) {
    s.onTile([{ text: list.join(''), x: cx, y: cy, size: (n > 1 ? 7.8 : 10) / PT }], side * 0.72);
    return;
  }
  // longer names in two columns, read from the right like the rest of a seal
  const rows = n <= 3 ? n : Math.ceil(n / 2);
  const size = sealSize(n);
  const pitch = size * (rows === 3 ? 1.015 : 1.04);
  const aside = n <= 3 ? 0 : size * (rows === 3 ? 0.6 : 0.55);
  s.onTile(
    list.map((text, i) => ({
      text,
      x: cx + (i < rows ? aside : -aside),
      y: cy + ((i % rows) - (rows - 1) / 2) * pitch,
      size: size / PT,
    }))
  );
}

/** 四隅: each corner has one job: who, which company, where, how to reach them. */
const kado: Style = {
  roles: () => ({ name: 'bold' }),
  draw(s) {
    const { shared, tight } = s.step;
    const [left, right] = [5.8, 5.8];
    const both = s.width - left - right - 4; // what two corners have between them
    const base = tight ? 51 : 48.9;
    const nameSize = 12;
    const line = (tight ? 4.4 : 6.2) + 0.83 * nameSize * PT;
    const work = (max: number) => [...s.rows('company', { max }), ...s.role({ max })];
    // name and company share the first baseline, reading and role the second
    const max = Math.max(42, both - Sheet.widest(work(Infinity)));
    const type = { tracking: 0.06, ink: s.accent };
    let name = s.name(nameSize, { ...type, max });
    // the company's lines can break into shorter ones, a family name can't
    if (name.some((row) => row.over.length)) name = s.name(nameSize, { ...type, max: 52 });
    const namePitch = (name[0]?.size ?? 0) * PT * NAME_LEADING;
    const who = s.stack(name, left, { first: line }, namePitch);
    s.stack(s.rows('yomi', { max }), left, {
      first: name.length ? who.bottom + s.pitch * 1.1 : line,
      with: who,
    });
    const other = s.stack(work(both - Sheet.widest(name)), -right, { first: line });

    const reach = s.contact(CONTACT.slice(1), shared ? both - 24 : 47, 'right');
    if (s.qr || (shared && reach.some((row) => row.isBroken))) {
      // the code has a corner to itself, and the address joins the other contacts;
      // a long mail address needs the width as well
      s.code(left, base - QR_SIZE);
      const all = s.contact(CONTACT, s.qr ? both - QR_SIZE : s.width - left - right, 'right');
      if (s.stack(all, -right, { bottom: base }).top - other.bottom < 4) s.cramp(1);
      return;
    }
    const address = s.contact([CONTACT[0]], Math.min(38, both - Sheet.widest(reach)));
    s.stack(address, left, { bottom: base });
    const { top } = s.stack(reach, -right, { bottom: base });
    if (top - other.bottom < 5) s.cramp(1); // four corners, not two columns
  },
};

export const STYLES: Record<StyleId, Style> = { yohaku, tate, dai, men, in: inn, kado };
