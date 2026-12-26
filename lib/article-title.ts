/** The transition name of an article's title, from its address in a list or from its slug on its own page: the same one, so the
    title goes from the first to the second (krizaka-internal#8359). */
export const articleTitleName = (address: string): string => `article-${address.split("/").filter(Boolean).at(-1)}`;
