import { useContext, useEffect, useState } from "react";
import { I18nContext } from "./i18nContext";
import { translations, type Language, type Translations } from "./i18n.constants";

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    return {
      lang: "en" as Language,
      setLang: () => {},
      t: (key: keyof Translations) => translations.en[key] || key,
    };
  }
  return context;
}

/** A message on screen is already written in one language: it goes away when another one is chosen. */
export function useMessage<T>(empty: T) {
  const { lang } = useI18n();
  const [message, setMessage] = useState(empty);
  useEffect(() => setMessage(empty), [empty, lang]);
  return [message, setMessage] as const;
}
