/** A title as the pages of the family draw it: closed by a full stop, unless it already ends with a mark. */
export const asSentence = (title: string) => (/[.?!…]$/.test(title) ? title : `${title}.`);
