export function workspaceReturnPath(value: string | null): string | undefined {
  if (!value?.startsWith("/")) return;
  try {
    const base = "https://workspace.invalid";
    const parsed = new URL(value, base);
    if (parsed.origin === base && !parsed.pathname.startsWith("//")) return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return;
  }
}
