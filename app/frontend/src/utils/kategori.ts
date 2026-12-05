// ponytail: the four MVP categories are translated in the i18n files, keyed by
// a slug of the Indonesian name. A category UNSOED adds without an entry falls
// back to its stored name; replacing this with a DB translation table is a
// schema decision, not a UI one.
const slug = (nama: string) =>
  nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function kategoriName(nama: string, t: (key: string) => string) {
  const key = `kategori.${slug(nama)}`
  const translated = t(key)
  return translated === key ? nama : translated
}
