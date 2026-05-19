import { createContext, useContext, useState, useCallback } from 'react';
import en from './en.js';
import hi from './hi.js';

const languages = { en, hi };
const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState('en');

  const t = useCallback((key, params = {}) => {
    const keys = key.split('.');
    let value = languages[lang];
    for (const k of keys) {
      if (value && typeof value === 'object') value = value[k];
      else return key;
    }
    if (typeof value === 'string') {
      return value.replace(/{(\w+)}/g, (_, p) => params[p] !== undefined ? params[p] : `{${p}}`);
    }
    return key;
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLang(prev => prev === 'en' ? 'hi' : 'en');
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, t, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
