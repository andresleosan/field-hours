import { useEffect, useState, type ReactNode } from "react";
import { I18nContext } from "./i18nContext";
import { locales, translations, type Language, type Translations } from "./i18n.constants";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem("fh_lang") as Language;
    if (saved && (saved === "es" || saved === "en" || saved === "pt")) {
      return saved;
    }
    return "en";
  });

  const setLang = (newLang: Language) => {
    setLangState(newLang);
    localStorage.setItem("fh_lang", newLang);
  };

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? locales.en : lang;
    document.title = translations[lang].documentTitle;
  }, [lang]);

  const t = (key: keyof Translations): string => {
    return translations[lang]?.[key] || translations.en[key] || key;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}
