const format = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

/** A stored YYYY-MM-DD date in the reader's own format; empty stays empty. */
export const formatDate = (iso?: string) => (iso ? format.format(new Date(`${iso}T00:00:00Z`)) : "");
