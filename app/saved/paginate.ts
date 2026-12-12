// Page is clamped so ticking the last row on the last page doesn't strand you on an empty page.
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(1, Math.floor(page)), totalPages)
  const start = (current - 1) * pageSize
  return { visible: items.slice(start, start + pageSize), page: current, totalPages }
}
