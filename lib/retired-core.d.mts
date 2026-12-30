type RedirectMap = Record<string, Record<string, string>>;
export function retiredAddresses(map: RedirectMap): { locale: string; path: string; target: string }[];
export function formerSlugs(map: RedirectMap, slug: string): string[];
export function firstSlug(map: RedirectMap, slug: string): string;
export function isRedirectStub(html: string): boolean;
