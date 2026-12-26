import { LoadError, fromHere } from '../load';
import type { Char } from '../text';
import { decodeGlyph, type Glyph } from './codec';
import { emOf, familyOf, isLatinFace, type Chain, type FaceId } from './faces';
import {
  cjkSliceFinder,
  fileOf,
  latinSlice,
  type SliceData,
  type SliceFinder,
  type SliceIndex,
} from './slices';

/** Reads one JSON file below /card-fonts. */
export type FontSource = (path: string) => Promise<unknown>;

/** In the browser: cached like any other file. */
export const fromSite: FontSource = async (path) => {
  const file = await fromHere(`/card-fonts/${path}`);
  if (file === undefined) throw new LoadError('gone', path);
  return file;
};

/** The faces picked for one line, and what even the best of them can't set. */
export interface Faces {
  latin: FaceId;
  cjk: FaceId;
  missing: string[];
}

export interface Request {
  chain: Chain;
  chars: readonly Char[];
}

/** One script of one line, on its way down the chain of faces. */
interface Search {
  chain: readonly FaceId[];
  chars: string[];
  /** The best face so far and what it lacks. */
  at: number;
  missing: string[];
  /** The face to look at next. */
  next: number;
}

/** So many slices of each Japanese face are loaded for everybody: the kanji most names use. */
const COMMON = 8;
/** What Latin letters may need whatever they say: the word space, and a digit to centre a hyphen on. */
const ALWAYS = [' ', '0'];

/** Loads slices when they are first needed and hands out letters from memory. */
export class Fonts {
  private readonly cjkSlice: SliceFinder;
  private readonly slices = new Map<string, SliceData | null>();
  private readonly loading = new Map<string, Promise<void>>();
  private readonly glyphs = new Map<string, Glyph>();

  private constructor(
    private readonly read: FontSource,
    private readonly index: SliceIndex
  ) {
    this.cjkSlice = cjkSliceFinder(index);
  }

  static async open(read: FontSource = fromSite): Promise<Fonts> {
    return new Fonts(read, (await read('index.json')) as SliceIndex);
  }

  /** Load what most cards need from these faces, so that nobody waits for it later. */
  async ahead(faces: readonly FaceId[]): Promise<void> {
    await this.load(
      faces.flatMap((face) =>
        Array.from({ length: isLatinFace(face) ? 1 : COMMON }, (_, n) => this.file(face, n))
      )
    );
  }

  /**
   * Pick the faces for groups of lines and load what they need.
   *
   * A line is never patched with a single character from another family. If the
   * style's own face lacks one, the whole line moves to the next family, and so
   * does the rest of the group, because two almost equal faces side by side look
   * like a mistake. Only the simplified-Chinese face stays with the line that
   * needs it: its kanji have Chinese shapes, wrong for the Japanese lines.
   */
  async pick(groups: Request[][]): Promise<Faces[][]> {
    const search = (chain: readonly FaceId[], chars: string[]): Search => ({
      ...{ chain, chars, at: 0, next: 0 },
      missing: chars,
    });
    const all = groups.map((group) =>
      group.map(({ chain, chars }) => {
        const of = (script: 'latin' | 'cjk') =>
          chars.filter((c) => c.script === script).map((c) => c.text);
        const letters = of('latin');
        return {
          latin: search(chain.latin, letters.length ? [...ALWAYS, ...letters] : []),
          cjk: search(chain.cjk, of('cjk')),
        };
      })
    );
    const searches = all.flat().flatMap(({ latin, cjk }) => [latin, cjk]);

    // one face further down the chain at a time, all lines together
    for (;;) {
      const open = searches.filter((s) => s.next < s.chain.length && (!s.next || s.missing.length));
      if (!open.length) break;
      await this.load(open.flatMap((s) => this.files(s.chain[s.next], s.chars)));
      for (const s of open) {
        const missing = this.lacks(s.chain[s.next], s.chars);
        if (!s.next || missing.length < s.missing.length) Object.assign(s, { at: s.next, missing });
        s.next++;
      }
    }

    // the rest of a group follows a line that had to change to the second face
    const followers = all.flatMap((group) =>
      (['latin', 'cjk'] as const).flatMap((script) => {
        const own = group.map((line) => line[script]);
        return own.some((s) => s.at === 1) ? own.filter((s) => s.at === 0 && s.chain[1]) : [];
      })
    );
    await this.load(followers.flatMap((s) => this.files(s.chain[1], s.chars)));
    for (const s of followers) if (!this.lacks(s.chain[1], s.chars).length) s.at = 1;

    return all.map((group) =>
      group.map(({ latin, cjk }) => ({
        latin: latin.chain[latin.at],
        cjk: cjk.chain[cjk.at],
        missing: [...latin.missing, ...cjk.missing],
      }))
    );
  }

  private lacks(face: FaceId, clusters: readonly string[]): string[] {
    return [...new Set(clusters)].filter((c) => !this.glyph(face, c));
  }

  /** The address of the file with this slice, or null when the family has nothing in it. */
  private file(face: FaceId, slice: number): string | null {
    const n = fileOf(this.index.has[familyOf(face)], slice);
    return n === null ? null : `${this.index.version}/${face}/${n}.json`;
  }

  private where(face: FaceId, cluster: string): string | null {
    const n = isLatinFace(face) ? latinSlice(cluster) : this.cjkSlice(cluster);
    return n === null ? null : this.file(face, n);
  }

  private files(face: FaceId, clusters: readonly string[]): (string | null)[] {
    return clusters.map((c) => this.where(face, c));
  }

  /**
   * Ask for files, sorted by name: the order in which they are needed would
   * say something about what was typed.
   */
  private async load(paths: (string | null)[]): Promise<void> {
    const wanted = [...new Set(paths)].filter((p) => p !== null && !this.slices.has(p)) as string[];
    const number = (path: string) => +/(\d+)\.json$/.exec(path)![1];
    const folder = (path: string) => path.replace(/[^/]+$/, '');
    wanted.sort((a, b) => folder(a).localeCompare(folder(b)) || number(a) - number(b));
    await Promise.all(
      wanted.map((path) => {
        let job = this.loading.get(path);
        if (!job) {
          job = this.read(path)
            .then((slice) => void this.slices.set(path, slice as SliceData))
            .finally(() => this.loading.delete(path)); // so that a failed download can be tried again
          this.loading.set(path, job);
        }
        return job;
      })
    );
  }

  /**
   * A character's outline, or undefined when the face doesn't have it.
   * `upright` asks for the form used in vertical text, if there is one.
   */
  glyph(face: FaceId, cluster: string, upright = false): Glyph | undefined {
    // some faces could draw an accent by itself, but it has no letter to sit on
    if (/^\p{M}/u.test(cluster)) return undefined;
    const path = this.where(face, cluster);
    const slice = path && this.slices.get(path);
    if (!slice) return undefined;
    const [base] = cluster;
    let key = cluster;
    if (!slice.glyphs[key] && slice.same?.includes(cluster)) key = base;
    if (upright && slice.glyphs[`${key}|`]) key = `${key}|`;
    const code = slice.glyphs[key];
    if (code === undefined) return undefined;
    const id = `${face} ${key}`;
    let glyph = this.glyphs.get(id);
    if (!glyph) this.glyphs.set(id, (glyph = decodeGlyph(code)));
    return glyph;
  }

  /** Kerning between two letters, in em. */
  kern(face: FaceId, left: string, right: string): number {
    const path = this.file(face, Math.max(latinSlice(left), latinSlice(right)));
    const slice = path && this.slices.get(path);
    if (!slice) return 0;
    const row = slice.kern?.find(([letters]) => letters.includes(left))?.[1];
    for (const value in row) if (row[value].includes(right)) return +value / emOf(face);
    return 0;
  }
}
