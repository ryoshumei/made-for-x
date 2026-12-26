import { fromHere } from '../load';
import type { PostalSlice } from './slices';

/** Reads the file for the first three digits of a code, or null when this site has none. */
export type PostalSource = (area: string) => Promise<PostalSlice | null>;

export const postalFromSite: PostalSource = async (area) =>
  ((await fromHere(`/card-postal/${area}.json`)) as PostalSlice | undefined) ?? null;

/** Keeps what has been loaded, so correcting an address asks for nothing twice. */
export class PostalCodes {
  private readonly areas = new Map<string, Promise<PostalSlice | null>>();
  private readonly here = new Map<string, PostalSlice | null>();

  constructor(private readonly read: PostalSource = postalFromSite) {}

  /** What the area around a code looks like; null when the site was built without the list. */
  around(code: string): Promise<PostalSlice | null> {
    const area = code.slice(0, 3);
    let job = this.areas.get(area);
    if (!job) {
      job = this.read(area);
      this.areas.set(area, job);
      job.then(
        (list) => this.here.set(area, list),
        () => this.areas.delete(area) // so that a failed download can be tried again
      );
    }
    return job;
  }

  /** The same without waiting: undefined as long as it isn't here. */
  known(code: string): PostalSlice | null | undefined {
    return this.here.get(code.slice(0, 3));
  }
}
