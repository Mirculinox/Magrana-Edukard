import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { MagranaI18nProvider, normalizeLocale, useMagranaI18n, type MagranaLocale } from '@magrana/ui';
import App from './App';
import { EDUKARD_MESSAGES } from './i18n/messages';
import './index.css';

let suppressParentLocaleNotify = false;

function EdukardLocaleSync() {
  const { locale, setLocale } = useMagranaI18n();
  const localeRef = React.useRef(locale);
  localeRef.current = locale;

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source === window) return;
      if (event.data?.type === 'MAGRANA_LOCALE_CHANGE' || event.data?.type === 'MAGRANA_SSO_INIT') {
        const next = normalizeLocale(event.data?.locale);
        if (next && next !== localeRef.current) {
          suppressParentLocaleNotify = true;
          try {
            setLocale(next);
          } finally {
            suppressParentLocaleNotify = false;
          }
        }
      }
    };
    window.addEventListener('message', onMessage);
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'MAGRANA_REQUEST_LOCALE' }, '*');
      }
    } catch {
      // ignore
    }
    return () => window.removeEventListener('message', onMessage);
  }, [setLocale]);
  return null;
}

const notifyParentLocale = (locale: MagranaLocale) => {
  if (suppressParentLocaleNotify) return;
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'MAGRANA_LOCALE_CHANGE', locale }, '*');
    }
  } catch {
    // ignore
  }
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MagranaI18nProvider appMessages={EDUKARD_MESSAGES} onLocaleChange={notifyParentLocale}>
      <EdukardLocaleSync />
      <App />
    </MagranaI18nProvider>
  </React.StrictMode>
);
