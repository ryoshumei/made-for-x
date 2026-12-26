/** Breaks a good PDF in one precise way, to see whether the check notices. */
import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream, type PDFPage } from 'pdf-lib';

/** Change the file's objects. Without a change the result still passes every rule. */
export async function tamper(
  pdf: Uint8Array,
  change: (doc: PDFDocument, page: PDFPage) => unknown = () => {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdf, { updateMetadata: false });
  await change(doc, doc.getPages()[0]);
  const saved = await doc.save({
    useObjectStreams: false,
    updateFieldAppearances: false,
    addDefaultPage: false,
  });
  // the library always says 1.7
  saved.set(pdf.subarray(0, '%PDF-1.3'.length));
  return saved;
}

/** Change the first page's drawing program. */
export const redraw = (pdf: Uint8Array, change: (code: string) => string): Promise<Uint8Array> =>
  tamper(pdf, (doc, page) => {
    const ref = page.node.get(PDFName.of('Contents'))!;
    const stream = doc.context.lookup(ref) as PDFRawStream;
    const code = Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
    const next = change(code);
    if (next === code) throw new Error('nothing was changed');
    page.node.set(PDFName.of('Contents'), doc.context.register(doc.context.stream(next)));
  });

/** The program's painted outlines, one string each, colours apart. */
export const parts = (code: string): string[] =>
  code.split(/(?<= k\n)|(?<=\nf\n)/).filter((part) => part.trim());

export const isColour = (part: string): boolean => / k\n$/.test(part);
/** The QR code is the only outline with this many areas. */
export const isCode = (part: string): boolean => (part.match(/ m\n/g) ?? []).length > 40;

/** Move or scale one part, in millimetres. */
export const moved = (part: string, x: number, y: number, scale = 1, cx = 0, cy = 0): string => {
  const pt = (mm: number) => ((mm * 72) / 25.4).toFixed(3);
  return `q ${scale} 0 0 ${scale} ${pt(x + cx * (1 - scale))} ${pt(y + cy * (1 - scale))} cm\n${part}Q\n`;
};
