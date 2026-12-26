/** A file of this site that can't be had right now, and what the person can do about it. */
export class LoadError extends Error {
  constructor(
    /** `gone`: the site has a newer version, so the page has to be reloaded. */
    readonly why: 'gone' | 'offline',
    path: string
  ) {
    super(`${path}: ${why}`);
  }
}

/** From this site and nowhere else, without cookies. Undefined when the file isn't there. */
export async function fromHere(path: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, { credentials: 'omit' });
  } catch {
    throw new LoadError('offline', path);
  }
  if (response.status === 404) return undefined;
  if (!response.ok) throw new LoadError('offline', path);
  try {
    return await response.json();
  } catch {
    throw new LoadError('offline', path); // cut off half way
  }
}
