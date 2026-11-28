import { useEffect, useState } from "react";

export type Language = "ru" | "en";
export type Theme = "light" | "dark";

const languageKey = "skills-toolkit-language";
const themeKey = "skills-toolkit-theme";

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The preference still applies to the current session.
  }
}

export function usePreferences() {
  const [language, setLanguage] = useState<Language>(() =>
    read(languageKey) === "en" ? "en" : "ru",
  );
  const [preference, setPreference] = useState<Theme | null>(() => {
    const value = read(themeKey);
    return value === "dark" || value === "light" ? value : null;
  });
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const theme = preference ?? (systemDark ? "dark" : "light");
  useEffect(() => {
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const change = () => setSystemDark(scheme.matches);
    scheme.addEventListener("change", change);
    return () => scheme.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#1a1c19" : "#efeee9",
    );
  }, [theme]);
  return {
    language,
    theme,
    changeLanguage(next: Language) {
      setLanguage(next);
      write(languageKey, next);
    },
    changeTheme(next: Theme) {
      setPreference(next);
      write(themeKey, next);
    },
  };
}
