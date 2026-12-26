/** Saves a file that the page made itself. No server is involved. */

/** An iPhone or an iPad. The iPad calls itself a Mac, but no Mac has a touch screen. */
export const isAppleTouch = (agent: string, touches = 0): boolean =>
  /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1);

/**
 * As a download, by a link that is never part of the page: no script on it sees
 * the click. Safari on an iPhone opens every PDF in the tab, and the page would
 * be gone. A file it can't show it saves, so there it isn't called a PDF; the
 * name still says so.
 */
export function save(file: File, isApple = false): void {
  const link = document.createElement('a');
  const data = isApple ? new Blob([file], { type: 'application/octet-stream' }) : file;
  link.href = URL.createObjectURL(data);
  link.download = file.name;
  link.click();
  // some browsers begin to read only after they have asked where to put it
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
