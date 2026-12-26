import type { Card, Cmd } from './types';

/** Colour that reaches the edge runs this far past the cut, in mm. */
export const BLEED = 3;
const POINTS = 72 / 25.4;

/**
 * The file a print shop gets: one page per card, front first.
 *
 * It holds filled outlines in CMYK and nothing else: no fonts, no pictures, no
 * transparency, no overprint, no crop marks. The pages are the bleed size and
 * their TrimBox is the finished card. Nothing in the file says who made it or
 * when, and no name appears as text.
 */
export async function cardPdf(cards: readonly Card[]): Promise<Uint8Array> {
  if (!cards.length) throw new Error('A PDF needs at least one card');
  for (const { side, problems } of cards)
    if (problems.length)
      throw new Error(
        `The ${side} can't be printed yet: ${problems.map((p) => p.kind).join(', ')}`
      );

  const file = new Writer();
  // PDF 1.3 knows neither transparency nor layers, so no program has to flatten anything
  file.text('%PDF-1.3\n');
  file.bytes([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]); // tells mail programs that this isn't text
  const pages = cards.map((_, i) => 4 + 2 * i);
  file.object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  file.object(
    2,
    `<< /Type /Pages /Count ${cards.length} /Kids [${pages.map((n) => `${n} 0 R`).join(' ')}] >>`
  );
  file.object(3, '<< /Producer (madeforx.com) /Trapped /False >>');
  for (const [i, card] of cards.entries()) {
    const [w, h] = [card.width, card.height];
    const full = `[0 0 ${box(w + 2 * BLEED)} ${box(h + 2 * BLEED)}]`;
    const trim = `[${box(BLEED)} ${box(BLEED)} ${box(BLEED + w)} ${box(BLEED + h)}]`;
    file.object(
      pages[i],
      `<< /Type /Page /Parent 2 0 R /MediaBox ${full} /BleedBox ${full} /TrimBox ${trim} ` +
        `/Resources << /ProcSet [/PDF] >> /Contents ${pages[i] + 1} 0 R >>`
    );
    const plain = new TextEncoder().encode(drawing(card));
    const packed = await deflate(plain);
    const data = packed ?? plain;
    const filter = packed ? '/Filter /FlateDecode ' : '';
    file.object(pages[i] + 1, `<< ${filter}/Length ${data.length} >>`, data);
  }
  return file.finish();
}

/** The card's outlines as drawing operators: set the ink, fill each outline by itself. */
function drawing(card: Card): string {
  const x = (mm: number) => short((mm + BLEED) * POINTS);
  const y = (mm: number) => short((card.height + BLEED - mm) * POINTS); // PDF counts upwards
  const lines: string[] = [];
  let ink = '';
  for (const { ink: next, outlines } of card.shapes) {
    const set = `${next.cmyk.map(short).join(' ')} k`;
    if (set !== ink) lines.push((ink = set));
    for (const outline of outlines) lines.push(...steps(outline, x, y), 'f');
  }
  return `${lines.join('\n')}\n`;
}

function steps(outline: Cmd[], x: (mm: number) => string, y: (mm: number) => string): string[] {
  let [px, py] = [0, 0];
  const at = (mx: number, my: number) => `${x(mx)} ${y(my)}`;
  return outline.map((s) => {
    if (s[0] === 'Z') return 'h';
    let line: string;
    if (s[0] === 'Q') {
      // the same curve, raised to the degree PDF uses
      const [, cx, cy, ex, ey] = s;
      const near = (from: number, control: number) => from + (2 / 3) * (control - from);
      line = `${at(near(px, cx), near(py, cy))} ${at(near(ex, cx), near(ey, cy))} ${at(ex, ey)} c`;
    } else if (s[0] === 'C') {
      line = `${at(s[1], s[2])} ${at(s[3], s[4])} ${at(s[5], s[6])} c`;
    } else line = `${at(s[1], s[2])} ${s[0] === 'M' ? 'm' : 'l'}`;
    [px, py] = s.slice(-2) as [number, number];
    return line;
  });
}

/** Three decimals of a point are a third of a thousandth of a millimetre. */
const short = (n: number): string => String(Math.round(n * 1000) / 1000 || 0);
const box = (mm: number): string => (mm * POINTS).toFixed(4);

/** Every browser since 2023 and Node can do this. Without it the file is just larger. */
async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const packed = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

/** Collects the file and remembers where each object starts, as its last table must say. */
class Writer {
  private readonly parts: Uint8Array[] = [];
  private readonly starts: number[] = [];
  private length = 0;

  bytes(data: ArrayLike<number>): void {
    this.parts.push(Uint8Array.from(data));
    this.length += data.length;
  }

  text(text: string): void {
    this.bytes(new TextEncoder().encode(text));
  }

  object(id: number, dictionary: string, stream?: Uint8Array): void {
    this.starts[id] = this.length;
    this.text(`${id} 0 obj\n${dictionary}\n`);
    if (stream) {
      this.text('stream\n');
      this.bytes(stream);
      this.text('\nendstream\n');
    }
    this.text('endobj\n');
  }

  finish(): Uint8Array {
    const table = this.length;
    const rows = this.starts.slice(1).map((at) => `${String(at).padStart(10, '0')} 00000 n \n`);
    this.text(
      `xref\n0 ${rows.length + 1}\n0000000000 65535 f \n${rows.join('')}` +
        `trailer\n<< /Size ${rows.length + 1} /Root 1 0 R /Info 3 0 R >>\n` +
        `startxref\n${table}\n%%EOF\n`
    );
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const part of this.parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
}
