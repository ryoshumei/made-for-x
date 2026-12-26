import type { Question } from './layout/words';

/** What a card can say about someone, as typed. The layout works from whatever is there. */
export interface Person {
  company?: string;
  companyEn?: string;
  dept?: string;
  deptEn?: string;
  title?: string;
  titleEn?: string;
  name?: string;
  /** How the name is read, in kana. */
  yomi?: string;
  /** The name in Latin letters. */
  roma?: string;
  /** 000-0000, without the 〒. */
  zip?: string;
  addr?: string;
  addrEn?: string;
  tel?: string;
  mobile?: string;
  fax?: string;
  mail?: string;
  url?: string;
  sns?: string;
  /** What the seal says, when somebody wrote it. Otherwise it shows the name. */
  seal?: string;
  /** The country of phone numbers that don't say it, as two letters: what the person answered. */
  country?: string;
  /** Of a name without a space: the family name in it, or all of it, when a list of names knows it. */
  family?: string;
  /** Parts that still say what they did before their counterpart in the other language was changed. */
  old?: readonly Part[];
}

/** One text of a person: a line of the front or its English, a postcode. */
export type Part = Exclude<keyof Person, 'country' | 'family' | 'old'>;

/** The lines of one side of the card, and the seal of one of the shapes. */
export type Field =
  | 'company'
  | 'dept'
  | 'title'
  | 'name'
  | 'yomi'
  | 'seal'
  | 'addr'
  | 'tel'
  | 'mobile'
  | 'fax'
  | 'mail'
  | 'url'
  | 'sns';

export type StyleId = 'yohaku' | 'tate' | 'dai' | 'men' | 'in' | 'kado';
export type Side = 'front' | 'back';

/** Outline commands in millimetres from the card's top left corner, y down. */
export type Cmd =
  | readonly ['M', number, number]
  | readonly ['L', number, number]
  | readonly ['Q', number, number, number, number]
  | readonly ['C', number, number, number, number, number, number]
  | readonly ['Z'];

/** Left, top, right, bottom in millimetres. */
export type Box = readonly [number, number, number, number];

export interface Ink {
  /** Cyan, magenta, yellow, black, 0 to 1. This is what prints. */
  cmyk: readonly [number, number, number, number];
  /** Roughly how that looks on white paper, for the screen. */
  rgb: string;
}

export interface Shape {
  kind: 'solid' | 'seal' | 'text' | 'qr';
  ink: Ink;
  /** Each outline is filled by itself; a line of type has one per character. */
  outlines: Cmd[][];
  /** For type: which character each outline draws. */
  letters?: string[];
  /** The ink's edges. */
  box: Box;
  /** The line this belongs to, when it is one. */
  field?: Field;
  /** A word the design puts in front of a number: TEL, 携帯. */
  isLabel?: true;
  /** The line was broken at a space, and this row begins behind it. */
  isApart?: true;
  text?: string;
  /** Type size in points. */
  size?: number;
}

/** Why this card can't go to a print shop yet. */
export type Problem =
  /**
   * These lines don't fit. Without the ones in `drop` everything does; it is
   * empty when only a shorter line helps, because nothing else is on the card.
   */
  | { kind: 'overflow'; fields: Field[]; drop: Field[] }
  /** No typeface of this style can set the line because it lacks these characters. */
  | { kind: 'missing'; field: Field; chars: string[] }
  /** The QR code holds so much that its squares would be too small to scan. */
  | { kind: 'qr' }
  /** What is drawn is not what was typed. This is a fault of ours, and the card must not print. */
  | { kind: 'differs'; field: Field | 'qr' }
  /** There is nothing on this side. */
  | { kind: 'empty' };

export interface Card {
  style: StyleId;
  side: Side;
  /** Finished size in millimetres; colour runs 3 mm past it. */
  width: number;
  height: number;
  /** In drawing order, the lowest first. */
  shapes: Shape[];
  /** Empty when the card is ready to print. */
  problems: Problem[];
  /** Lines whose English was made by code: ask the person to check them. */
  guessed: Field[];
  /** Lines of the front this side has no English for. */
  untranslated: Field[];
  /** Parts of the address its English leaves out, most often the building's name. */
  left?: string[];
  /** Lines that are printed as typed because they could not be understood: ask about them. */
  unclear: Question[];
  /** What the QR code has to say, when one was asked for. */
  code?: string;
  /** One was asked for, but there is no website, mail address or phone number to put in it. */
  noCode?: true;
}
