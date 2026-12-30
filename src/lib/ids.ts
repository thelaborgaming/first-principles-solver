let counter = 0;
/** Ids that sort in the order they were made, so lists keep that order. */
export function newId(): string {
  counter = (counter + 1) % 46656;
  return `z${Date.now().toString(36)}${counter.toString(36).padStart(3, "0")}-${crypto.randomUUID().slice(0, 8)}`;
}
