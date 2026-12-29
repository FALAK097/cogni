import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredTheme(storageKey: string): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // Storage can be unavailable in private browsing or embedded contexts.
  }
  return null;
}

function applyTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");
  root.style.colorScheme = resolved;
}

function themeInitScript(
  storageKey: string,
  defaultTheme: Theme,
  forcedTheme: ResolvedTheme | undefined,
) {
  return `(function(){try{var k=${JSON.stringify(storageKey)};var d=${JSON.stringify(
    defaultTheme,
  )};var f=${JSON.stringify(forcedTheme ?? null)};var s=null;try{s=window.localStorage.getItem(k)}catch(e){}var t=(s==='light'||s==='dark'||s==='system')?s:d;var r=f||t;if(r==='system'){r=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var el=document.documentElement;el.classList.toggle('dark',r==='dark');el.classList.toggle('light',r==='light');el.style.colorScheme=r;}catch(e){}})();`;
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "cogni-theme",
  forcedTheme,
}: {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  forcedTheme?: ResolvedTheme;
}) {
  // Keep the first client render identical to the server render to avoid hydration
  // mismatches; the blocking inline script and layout effects reconcile before paint.
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("light");

  const resolvedTheme: ResolvedTheme = forcedTheme ?? (theme === "system" ? systemTheme : theme);

  useIsomorphicLayoutEffect(() => {
    const stored = readStoredTheme(storageKey);
    if (stored) setThemeState(stored);
    setSystemTheme(getSystemTheme());
  }, [storageKey]);

  useIsomorphicLayoutEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => setSystemTheme(media.matches ? "dark" : "light");
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const next = readStoredTheme(storageKey);
      setThemeState(next ?? defaultTheme);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [defaultTheme, storageKey]);

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, next);
        } catch {
          // Storage can be unavailable; the in-memory theme still updates.
        }
      }
    },
    [storageKey],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );

  return (
    <>
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: themeInitScript(storageKey, defaultTheme, forcedTheme),
        }}
      />
      <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    </>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "light" as Theme,
      resolvedTheme: "light" as ResolvedTheme,
      setTheme: () => {},
    };
  }
  return ctx;
}
