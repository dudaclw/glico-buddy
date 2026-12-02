export type AppTheme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
export const THEME_CHANGED_EVENT = "theme_changed";

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function isAppTheme(value: unknown): value is AppTheme {
  return value === "light" || value === "dark" || value === "system";
}

function updateMeta(name: string, content: string) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (meta) meta.content = content;
}

export function prefersDark() {
  return (
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches
  );
}

export function resolveTheme(theme: AppTheme): ResolvedTheme {
  if (theme === "system") return prefersDark() ? "dark" : "light";
  return theme;
}

export function applyTheme(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const body = document.body;
  const resolved = resolveTheme(theme);
  const isDark = resolved === "dark";

  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  root.style.colorScheme = isDark ? "dark" : "only light";

  if (body) {
    body.classList.remove("light", "dark");
    body.classList.add(resolved);
    body.style.colorScheme = isDark ? "dark" : "only light";
  }

  updateMeta("color-scheme", isDark ? "dark" : "only light");
  updateMeta("supported-color-schemes", isDark ? "dark" : "light");
  updateMeta("theme-color", isDark ? "#07142A" : "#FBF7F1");

  if (canUseStorage()) {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }
}

export function getStoredTheme(): AppTheme {
  if (!canUseStorage()) return "light";

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) || "light";
  return isAppTheme(savedTheme) ? savedTheme : "light";
}

export function setStoredTheme(theme: AppTheme) {
  applyTheme(theme);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(THEME_CHANGED_EVENT));
  }
}
