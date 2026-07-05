import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import ICU from 'i18next-icu'
import en from '../messages/en.json'
import ta from '../messages/ta.json'

export const SUPPORTED_LOCALES = ['en', 'ta'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

// Custom detector: the :locale URL segment is the source of truth (matches the old next-intl
// routing behavior), browser language is only a fallback for the very first visit before a
// locale is in the path.
const pathSegmentDetector = {
  name: 'pathSegment',
  lookup() {
    const seg = window.location.pathname.split('/')[1]
    return (SUPPORTED_LOCALES as readonly string[]).includes(seg) ? seg : undefined
  }
}

const languageDetector = new LanguageDetector()
languageDetector.addDetector(pathSegmentDetector)

// messages/en.json's top-level shape is already `{ Nav: {...}, Common: {...}, Landing: {...},
// ... }` - i18next's resource format per-language is exactly `{ [namespace]: {...keys} }`, so
// each top-level key is treated as its own namespace. This preserves every existing
// `useTranslations('Namespace')` + unprefixed `t('key')` call site as `useTranslation('Namespace')`
// + `t('key')` with zero call-site changes beyond the import/hook name, matching next-intl's
// per-namespace behavior instead of flattening into one dot-path blob.
const NAMESPACES = Object.keys(en)

// messages/en.json's placeholders (`{name}`, and ICU plural blocks like
// `{count, plural, one {# report} other {# reports}}`) are next-intl's ICU MessageFormat syntax,
// not react-i18next's own default interpolation (`{{var}}` + separate _one/_other keys). Rather
// than rewriting the JSON files to a different syntax, `i18next-icu` teaches i18next to parse
// ICU MessageFormat directly - the exact same placeholder syntax keeps working unmodified.
i18n
  .use(languageDetector)
  .use(ICU)
  .use(initReactI18next)
  .init({
    resources: { en, ta },
    ns: NAMESPACES,
    defaultNS: 'Common',
    fallbackLng: DEFAULT_LOCALE,
    detection: { order: ['pathSegment', 'navigator'], caches: [] },
    interpolation: { escapeValue: false }
  })

export default i18n
