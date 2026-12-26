/** From two cards to a file the person has in their hands. Nothing here talks to a server. */
import {
  cardPdf,
  differences,
  understand,
  type Card,
  type Person,
  type PostalSlice,
} from '@/lib/business-card';
import { isAppleTouch } from '@/lib/save-file';
import type { Content } from './press';

/** What is in one file. */
export type Pack = 'both' | 'front' | 'back';

/** meishi-kenichi-sato.pdf: only letters that survive every mail program and every shop's form. */
export function fileName(person: Person, pack: Pack = 'both'): string {
  const name = understand(person).name;
  const words = (name?.back ?? name?.front ?? '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9 -]/g, '')
    .toLowerCase()
    .split(/[ -]+/)
    .filter(Boolean);
  const which = pack === 'both' ? [] : [pack];
  return `${['meishi', ...words.join('-').slice(0, 40).split('-'), ...which].filter(Boolean).join('-')}.pdf`;
}

/**
 * The file for one card: its front, its back, or both in this order. Right
 * before it is made, each side is held against what was typed once more. A card
 * that differs is never handed out, and neither are two sides that don't belong
 * together.
 */
export async function makeFile(
  cards: readonly Card[],
  of: Content & { postal?: PostalSlice | null },
  name: string
): Promise<File> {
  const sides = cards.map(({ side }) => side).join(' and ');
  if (
    !/^(?:front(?: and back)?|back)$/.test(sides) ||
    cards.some((c) => c.style !== cards[0].style)
  )
    throw new Error(`Not a card: ${sides}`);
  for (const card of cards) {
    const { wording, person, postal, qr } = of;
    const wrong = differences(person, card, { ...wording[card.side], postal, qr });
    if (wrong.length) throw new Error(`Not what was typed: ${wrong.join(', ')}`);
  }
  const pdf = await cardPdf(cards);
  return new File([pdf as BlobPart], name, { type: 'application/pdf' });
}

export const canShare = (...files: File[]): boolean => {
  try {
    return !!navigator.canShare?.({ files });
  } catch {
    return false;
  }
};

/** What the browser tells about its share sheet: an app took the files, or nobody chose one. */
export type Shared = 'taken' | 'closed' | 'failed';

/** Hand the files to another app: Files, Mail, AirDrop. */
export async function share(files: File[]): Promise<Shared> {
  try {
    await navigator.share({ files });
    return 'taken';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'closed' : 'failed';
  }
}

export interface Browser {
  /** The page is open inside an app, whose browser may be unable to save files. */
  app?: 'line' | 'other';
  isApple: boolean;
}

/** Which kind of browser this is, by the name it gives itself. */
export function browserOf(agent: string, touches = 0): Browser {
  const isApple = isAppleTouch(agent, touches);
  if (/\bLine\//.test(agent)) return { app: 'line', isApple };
  const isOther =
    /\bFBA[NV]\b|\bFB_IAB\b|Instagram|\bTwitter|MicroMessenger|KAKAOTALK|Snapchat|musical_ly|TikTok/i.test(
      agent
    ) ||
    /; wv\)/.test(agent) ||
    (/iPhone|iPod|iPad/.test(agent) && /AppleWebKit/.test(agent) && !/Safari\//.test(agent));
  return isOther ? { app: 'other', isApple } : { isApple };
}

/** LINE opens a link with this parameter in the phone's own browser. */
export const OUTSIDE = '?openExternalBrowser=1';
