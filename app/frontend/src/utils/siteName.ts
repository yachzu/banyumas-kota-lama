import type { POI } from '../api/types'

// ponytail: the twelve MVP site names live in i18n keyed by identifier (same
// pattern as kategori). A POI added without an entry keeps its stored name;
// moving names into a translation table is a schema decision.
export function siteName(
  poi: Pick<POI, 'identifier' | 'nama'>,
  t: (key: string) => string,
) {
  const key = `poi.${poi.identifier}`
  const translated = t(key)
  return translated === key ? poi.nama : translated
}
