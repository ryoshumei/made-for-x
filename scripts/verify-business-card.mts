/**
 * Business cards as somebody else's software sees them. The print shop's rules
 * are tested in src/lib/business-card/__tests__; this adds what takes longer:
 *
 * 1. pdf.js, Firefox's PDF viewer, draws every sample card. Its picture must be
 *    the one the site shows (the SVG), pixel by pixel.
 * 2. The QR codes are scanned from that picture, at a laser printer's 350 dpi.
 * 3. Random people go through every style. Whatever is ready to print must
 *    pass the same print check as the samples.
 *
 * Leaves the PDFs and SVGs in out/business-card/ for a human to look at.
 *
 *   npm run verify:business-card                  everything, about half a minute
 *   npm run verify:business-card -- 100 7         100 random people from seed 7
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import jsqr from 'jsqr';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';
import {
  Fonts,
  INKS,
  cardPdf,
  cardSvg,
  makeCard,
  stylesFor,
  type Card,
  type Field,
  type InkId,
  type Person,
  type Side,
} from '../src/lib/business-card';
import { PEOPLE, SAYS } from '../src/lib/business-card/__tests__/people';
import { check, type Wanted } from '../src/lib/business-card/__tests__/print/check';
import { GREY } from '../src/lib/business-card/inks';
import { wordsOf } from '../src/lib/business-card/layout/words';
import { understand } from '../src/lib/business-card/lines';
import { qrText } from '../src/lib/business-card/qr';
import { textOf, type Char } from '../src/lib/business-card/text';

const [people = 40, seed = 1] = process.argv.slice(2).map(Number);
const out = 'out/business-card';
const DPI = 350;
mkdirSync(out, { recursive: true });

let failures = 0;
const report = (ok: boolean, label: string) => {
  console.log(`${ok ? 'ok' : 'FAIL'} - ${label}`);
  if (!ok) failures++;
};
const fonts = await Fonts.open(async (path) =>
  JSON.parse(await readFile(`public/card-fonts/${path}`, 'utf8'))
);

interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA
}

async function draw(pdf: Uint8Array): Promise<Picture[]> {
  const doc = await pdfjs.getDocument({ data: pdf.slice() }).promise;
  const pages: Picture[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale: DPI / 72 });
    const [width, height] = [Math.round(viewport.width), Math.round(viewport.height)];
    const canvas = createCanvas(width, height);
    const context = canvas.getContext('2d');
    await page.render({ canvasContext: context as never, viewport }).promise;
    pages.push({ width, height, data: context.getImageData(0, 0, width, height).data });
  }
  await doc.destroy();
  return pages;
}

/** How pdf.js shows each ink. Every program has its own idea of CMYK, so the SVG borrows it. */
async function screenInks(): Promise<Map<string, string>> {
  const inks = [...Object.values(INKS), GREY];
  const doc = await PDFDocument.create();
  const page = doc.addPage([10 * inks.length, 10]);
  const boxes = inks.map(({ cmyk }, i) => `${cmyk.join(' ')} k ${10 * i} 0 10 10 re f`);
  page.node.addContentStream(doc.context.register(doc.context.stream(boxes.join('\n'))));
  const [{ width, height, data }] = await draw(await doc.save());
  return new Map(
    inks.map(({ rgb }, i) => {
      const at = 4 * ((height >> 1) * width + Math.round(((i + 0.5) * width) / inks.length));
      return [rgb, `#${Buffer.from(data.slice(at, at + 3)).toString('hex')}`];
    })
  );
}

const inks = await screenInks();
async function onScreen(card: Card, { width, height }: Picture): Promise<Picture> {
  // a page is no whole number of pixels wide, so give the picture its exact scale
  const [w, h] = [width, height].map((pixels) => (pixels * 25.4) / DPI);
  const svg = cardSvg(card, { bleed: true })
    .replace(
      /width=".*?" height=".*?" viewBox=".*?"/,
      () => `width="${width}" height="${height}" viewBox="-3 -3 ${w} ${h}"`
    )
    .replace(/fill="(#\w{6})"/g, (all, rgb) => `fill="${inks.get(rgb) ?? rgb}"`);
  const { data } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width, height, data: new Uint8ClampedArray(data) };
}

/**
 * The largest difference of a patch of 3 x 3 pixels, from 0 to 255. Two
 * programs never blur an edge alike, so single pixels say nothing.
 */
function difference(a: Picture, b: Picture): number {
  const { width, height } = a;
  let most = 0;
  for (let y = 1; y < height - 1; y += 2)
    for (let x = 1; x < width - 1; x += 2)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const at = 4 * ((y + dy) * width + x + dx) + c;
            sum += a.data[at] - b.data[at];
          }
        most = Math.max(most, Math.abs(sum) / 9);
      }
  return most;
}

function scan({ data, width, height }: Picture): string | undefined {
  const found = jsqr(data, width, height);
  return found ? new TextDecoder().decode(Uint8Array.from(found.binaryData)) : undefined;
}

// ---- the samples, as pictures

let [pages, worst, codes, unread] = [0, 0, 0, 0];
for (const who of Object.keys(PEOPLE) as (keyof typeof PEOPLE)[])
  for (const style of stylesFor(PEOPLE[who]))
    for (const qr of [false, true]) {
      // what doesn't fit is left out, on both sides at once: some styles match the other one
      const [front, back] = await Promise.all(
        (['front', 'back'] as const).map(async (side) => {
          const [problem] = (await makeCard(PEOPLE[who], { style, side, qr }, fonts)).problems;
          return { hide: problem?.kind === 'overflow' ? problem.drop : [] };
        })
      );
      const cards: Card[] = [
        await makeCard(PEOPLE[who], { style, side: 'front', qr, ...front, other: back }, fonts),
        await makeCard(PEOPLE[who], { style, side: 'back', qr, ...back, other: front }, fonts),
      ];
      const name = `${out}/${who}-${style}${qr ? '-qr' : ''}`;
      const pdf = await cardPdf(cards);
      writeFileSync(`${name}.pdf`, pdf);
      for (const [i, picture] of (await draw(pdf)).entries()) {
        const side: Side = i ? 'back' : 'front';
        writeFileSync(`${name}-${side}.svg`, cardSvg(cards[i]));
        const most = difference(picture, await onScreen(cards[i], picture));
        pages++;
        worst = Math.max(worst, most);
        if (most > 32) report(false, `${name} ${side} differs from the screen by ${most}`);
        if (!qr) continue;
        codes++;
        const said = scan(picture);
        if (said === SAYS[who][side].qr) continue;
        unread++;
        report(false, `${name} ${side}: the code reads ${said}`);
      }
    }
report(worst <= 32, `${pages} pages look like the screen (largest difference ${worst.toFixed(0)})`);
report(!unread, `${codes} QR codes read from the picture at ${DPI} dpi`);

// ---- random people

let state = seed * 7919;
const random = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
const some = (chance: number, list: readonly string[]) =>
  random() < chance ? pick(list) : undefined;
const digits = (pattern: string) => pattern.replace(/0/g, () => String(Math.floor(random() * 10)));

const LATIN = [
  ...['Kenichi Sato', 'Al', 'JJ jj', 'Gỡ Ỹ', 'Nguyễn Văn An', 'Søren Åkjær', 'Officer Griffith'],
  ...['O’Brien Fitzgerald', 'María José Fernández de la Vega', 'Łukasz Żółć'],
  'Jean-Christophe de Montmorency-Bouteville',
];
const FAMILY =
  '佐藤 林 髙橋 山﨑 𠮷田 渡邉 辻󠄀 葛󠄀城 長谷川 勅使河原 陈 刘 小鳥遊 一 二階堂 東'.split(' ');
const GIVEN =
  '健一 さくら 美玲 彅 濵 真由美 洋 ジョン 葵 龍之介 ヴィクトリア・アレクサンドラ'.split(' ');
const HOSTS = 'example.com example.co.jp a.example.jp international-communications.example.co.jp';
const PHONES = [
  ...['03-0000-0000', '090-0000-0000', '0000-00-0000', '(00) 0000-0000', '+81 00-0000-0000'],
  ...['0120-000-000', '03-0000-0000 (内線 000)'],
];
function stranger(): Person {
  const phone = (chance: number) => some(chance, PHONES.map(digits));
  const host = pick(HOSTS.split(' '));
  return {
    name: random() < 0.8 ? `${pick(FAMILY)}${pick([' ', ' ', ''])}${pick(GIVEN)}` : pick(LATIN),
    roma: some(0.8, LATIN),
    yomi: some(0.35, ['サトウ ケンイチ', 'はせがわ まゆみ', 'ダヴィッド・フェルナンデス']),
    company: some(0.8, [
      ...['株式会社みほん', 'NPO法人あしたの森', '（株）ABC', '有限会社山田商店 渋谷支店'],
      ...['株式会社インターナショナル・コミュニケーションズ', 'スーパー・マーケット「まるや」'],
    ]),
    companyEn: some(0.6, ['Mihon Inc.', 'International Communications Holdings Co., Ltd.']),
    dept: some(0.5, ['営業部', '経営企画本部 グローバル戦略室', 'R&D', '第12開発グループ']),
    title: some(0.8, ['課長', '代表取締役社長', 'シニアソフトウェアエンジニア', 'Photographer']),
    zip: some(0.6, [digits('000-0000')]),
    addr: some(0.7, [
      ...['東京都渋谷区神南0-0-0 3F', '北海道札幌市中央区北一条西0丁目0番0号', '𠮷町0-0'],
      '大阪府大阪市北区梅田0-0-0 サンプルタワーウエスト 1203号室',
    ]),
    addrEn: some(0.5, ['1203 Sample Tower West, 0-0-0 Umeda, Kita-ku, Osaka 530-0001']),
    tel: phone(0.6),
    mobile: phone(0.6),
    fax: phone(0.35),
    mail: some(
      0.95,
      ['info', 'mayumi.hasegawa', 'waffle-house', 'x'].map((n) => `${n}@${host}`)
    ),
    url: some(0.6, [`https://www.${host}`, `https://${host}/office`]),
    sns: some(0.2, ['@mihon_design', 'X @sample']),
  };
}

const LABELS: Partial<Record<Field, Record<Side, string>>> = {
  tel: { front: 'TEL', back: 'Tel' },
  mobile: { front: '携帯', back: 'Mobile' },
  fax: { front: 'FAX', back: 'Fax' },
};
/** What a page has to say, from the typed lines and not from the drawing. */
function wantedOf(person: Person, card: Card, qr: boolean): Wanted {
  const { words, latin } = wordsOf(understand(person), card.side);
  const { seal, ...lines } = words;
  const texts = (Object.entries(lines) as [Field, Char[]][]).map(([field, chars]) =>
    [LABELS[field]?.[latin ? 'back' : 'front'], textOf(chars)].filter(Boolean).join(' ')
  );
  const isSealed = card.style === 'in' && words.name;
  return {
    texts,
    qr: qr ? qrText(person, card.side) : undefined,
    seal: isSealed && seal ? textOf(seal) : undefined,
    plan: card,
  };
}

let [ready, full] = [0, 0];
const before = failures;
for (let n = 0; n < people; n++) {
  const person = stranger();
  const side = pick(['front', 'back'] as const);
  const qr = random() < 0.5;
  const ink = pick([undefined, ...(Object.keys(INKS) as InkId[])]);
  for (const style of stylesFor(person)) {
    const card = await makeCard(person, { style, side, qr, ink }, fonts);
    if (card.problems.length) {
      full++;
      continue;
    }
    const [fault] = await check(await cardPdf([card]), [wantedOf(person, card, qr)]);
    if (fault) report(false, `${style} ${side}: ${JSON.stringify({ fault, person })}`);
    ready++;
  }
}
report(
  failures === before,
  `${ready} cards of ${people} random people (seed ${seed}) are fit to print; ${full} say why not`
);

console.log(failures ? `\n${failures} failed` : `\nall good; the files are in ${out}/`);
process.exit(failures ? 1 : 0);
