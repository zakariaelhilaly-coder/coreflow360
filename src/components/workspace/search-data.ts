export type SearchEntry = { id: string; label: string; description: string; path: string; context?: string }

export function searchPage(entries: SearchEntry[], query: string, page: number, pageSize = 8) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  const found = entries.filter(entry => words.every(word => normalize(entry.label + ' ' + entry.description).includes(word)))
  return { items: found.slice(page * pageSize, page * pageSize + pageSize), total: found.length }
}
