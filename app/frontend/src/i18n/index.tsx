/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { readLocal, writeLocal } from '../utils/storage'
import id from './id.json'
import en from './en.json'
import cn from './cn.json'
import jp from './jp.json'

const dictionaries = { id, en, cn, jp }
export type Lang = keyof typeof dictionaries

export const LANGUAGES: { code: Lang; label: string; flag: string }[] = [
  { code: 'id', label: 'Indonesia', flag: '/assets/flags/id.svg' },
  { code: 'en', label: 'English', flag: '/assets/flags/en.svg' },
  { code: 'cn', label: 'China (中文)', flag: '/assets/flags/cn.svg' },
  { code: 'jp', label: 'Japan (日本語)', flag: '/assets/flags/jp.svg' },
]

type I18nContextValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: string, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function initialLang(): Lang {
  const saved = readLocal('langPreference')
  return saved === 'en' || saved === 'cn' || saved === 'jp' ? saved : 'id'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)

  // Native language tag: drives CJK glyph selection and typography fallbacks.
  useEffect(() => {
    document.documentElement.lang = lang === 'cn' ? 'zh-Hans' : lang === 'jp' ? 'ja' : lang
  }, [lang])

  const setLang = (next: Lang) => {
    writeLocal('langPreference', next)
    setLangState(next)
  }

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const value = key.split('.').reduce<unknown>(
        (node, part) => (node as Record<string, unknown>)?.[part],
        dictionaries[lang],
      )
      if (typeof value !== 'string') return key
      return value.replace(/\{(\w+)\}/g, (match, name: string) =>
        params && name in params ? String(params[name]) : match,
      )
    },
    [lang],
  )

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) throw new Error('useI18n harus dipakai di dalam I18nProvider')
  return context
}
