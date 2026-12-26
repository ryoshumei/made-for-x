import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TextEncoder } from 'node:util';

globalThis.TextEncoder ??= TextEncoder; // every browser has one, and jsdom doesn't

const PUBLIC = join(process.cwd(), 'public');

/** Every file the page asked for, in order. */
export const asked: string[] = [];
/** Set to make the network fail, or to hold an answer back. */
export const network: {
  fails?: (path: string) => boolean;
  wait?: (path: string) => Promise<void>;
} = {};

/** This site's own files from the disk, as fetch would bring them. */
export const fetchFromDisk = async (path: string, init?: RequestInit): Promise<Response> => {
  const isPage = init?.method === 'HEAD'; // the page looks whether the site answers at all
  if (!isPage) asked.push(path);
  await network.wait?.(path);
  if (network.fails?.(path)) throw new TypeError('Failed to fetch');
  if (isPage) return { ok: true, status: 200 } as Response;
  const file = join(PUBLIC, path);
  if (!existsSync(file)) return { ok: false, status: 404 } as Response;
  const body = readFileSync(file, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(body) } as Response;
};
