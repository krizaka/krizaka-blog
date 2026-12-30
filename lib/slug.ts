/** A slug as the files of content/ write it, words of a-z and 0-9 joined by hyphens: what an address may hold of a name read from the disk.
    Anything else stops the build. */
export function slugOf(name: string): string {
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) return name;
  throw new Error(`${JSON.stringify(name)} is not a slug`);
}
