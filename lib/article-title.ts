/** The transition name of an article's title, from its whole address: the link of a list and the article's own page give the same one,
    so the title goes from the first to the second (krizaka-internal#8359). The language is part of it: French and English are two
    documents, each scrolled where it is, and one name for both would carry the title across the screen. */
export const articleTitleName = (address: string): string =>
  ["article", ...address.split("/").filter(Boolean)].join("-");

/** A title whose French punctuation stays with its word: « IA : ce que » never starts a line with the colon. */
export const unbrokenTitle = (title: string): string =>
  title.replace(/ (?=[:;?!»])/g, "\u00a0").replaceAll("« ", "«\u00a0");
