export function storageMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const inner = (error as { inner?: { name?: string } } | null)?.inner?.name;
  if (name === "QuotaExceededError" || inner === "QuotaExceededError")
    return "This browser’s storage is full. Download a backup, free some space, then try again.";
  return "This browser could not open its storage. Leave private browsing, or try another browser, then reload.";
}
