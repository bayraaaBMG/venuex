/** RFC 4180 CSV: хашилт, таслал, мөр таслалттай нүдийг дэмжинэ. */
export function parseCsv(input: string): Record<string, string>[] {
  const text = input.replace(/^\ufeff/, '')
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"' && cell === '') quoted = true
    else if (c === ',') { rows.at(-1)!.push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]) }
    else cell += c
  }
  if (quoted) throw new Error('CSV: хаагдаагүй хашилт байна')
  rows.at(-1)!.push(cell.replace(/\r$/, ''))
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()))
  if (!header) return []
  return body.map((row, i) => {
    if (row.length !== header.length) throw new Error(`CSV: ${i + 2}-р мөрөнд ${header.length} биш ${row.length} багана байна`)
    return Object.fromEntries(header.map((h, j) => [h.trim(), row[j].trim()]))
  })
}

/** Excel томьёо гүйцэтгэхээс сэргийлж =, @, +, - эхлэлтэй текстийн өмнө ' тавина (тоо, утаснаас бусад). */
const escape = (value: unknown) => {
  let s = value === undefined || value === null ? '' : String(value)
  if (/^[=@+\-\t\r]/.test(s) && !/^[+-]?[\d\s.-]+$/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  return '\ufeff' + [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((r) => r.map(escape).join(',')).join('\r\n') + '\r\n'
}
