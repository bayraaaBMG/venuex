/**
 * npm run data -- <команд>
 *   collect          OSM, Wikidata-аас дахин татна (нийтийн сервер: шаардлагатай үед л)
 *   check            нийтлэхгүйгээр шалгаж, тайлан хэвлэнэ
 *   build            шалгаж src/data/ руу нийтэлнэ
 *   import <файл>    CSV эсвэл JSON → data/submissions/ (хүн зөвшөөртөл нийтлэгдэхгүй)
 *   export [файл]    нийтлэгдсэн жагсаалтыг CSV эсвэл JSON болгоно
 *   stale [хоног]    шалгах хугацаа нь өнгөрсөн баримтууд (анхдагч 180)
 *   report           docs/DATA_COVERAGE.md-г бодит өгөгдлөөс үүсгэнэ
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { venueTypes, categoryOf, layoutOf, type VenueType } from '../src/domain/taxonomy.ts'
import { venue as venueSchema } from '../src/domain/schema.ts'
import type { Venue } from '../src/domain/types.ts'
import { collect } from './collect.ts'
import { parseCsv, toCsv } from './csv.ts'
import { build, publish, readJson, slugify, writeJson } from './publish.ts'
import { coverageReport } from './report.ts'

const COLUMNS = ['id', 'name', 'nameEn', 'types', 'region', 'soum', 'district', 'lat', 'lng', 'address', 'phone', 'email', 'website', 'openingHours', 'capacity', 'source', 'status', 'checkedAt']
const today = () => new Date().toISOString().slice(0, 10)
const published = () => readJson<{ venues: Venue[] }>('src/data/venues.json').venues

/** CSV/JSON мөрийг саналын бичлэг болгоно. Бүх утга UNVERIFIED: оруулагч status зааж чадахгүй. */
export function toSubmission(row: Record<string, unknown>, line: number) {
  const get = (k: string) => { const v = String(row[k] ?? '').trim(); return v === '' ? undefined : v }
  const types = (get('types') ?? '').split(/[;|]/).map((t) => t.trim()).filter(Boolean)
  const bad = types.filter((t) => !Object.hasOwn(venueTypes, t))
  if (!types.length || bad.length) throw new Error(`${line}-р мөр: types буруу (${bad.join(', ') || 'хоосон'})`)
  const fact = <T>(value: T | undefined) => (value === undefined ? undefined : { value, source: 'submission', status: 'UNVERIFIED', checkedAt: null })
  const number = (k: string) => { const v = get(k); if (v === undefined) return undefined; if (!Number.isFinite(+v)) throw new Error(`${line}-р мөр: ${k} тоо биш`); return +v }
  const [lat, lng] = [number('lat'), number('lng')]
  if ((lat === undefined) !== (lng === undefined)) throw new Error(`${line}-р мөр: lat, lng хоёулаа хэрэгтэй`)
  const name = get('name') ?? ''
  const record = JSON.parse(JSON.stringify({
    name, nameEn: get('nameEn'), types, region: get('region'), soum: get('soum'), district: get('district'),
    location: fact(lat === undefined ? undefined : { lat, lng }), address: fact(get('address')), phone: fact(get('phone')), email: fact(get('email')),
    website: fact(get('website')), openingHours: fact(get('openingHours')), capacity: fact(number('capacity')),
  }))
  const main = types[0] as VenueType
  const check = venueSchema.safeParse({
    ...record, id: slugify(name) || 'x', category: categoryOf(main), layoutId: layoutOf(main),
    listing: { source: 'submission', status: 'UNVERIFIED', checkedAt: null },
  })
  if (!check.success) throw new Error(`${line}-р мөр: ${check.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
  return { key: `submission/${slugify(`${name}-${record.region}-${record.soum ?? record.district ?? ''}`)}`, ...record }
}

async function main([command, arg]: string[]) {
  if (command === 'collect') return collect()
  if (command === 'check' || command === 'build') {
    const b = build()
    console.log(`${b.venues.length} газар; координаттай ${b.venues.filter((v) => v.location).length}; нэгтгэсэн ${b.merged.length}; хассан ${b.rejected.length}`)
    console.log(`Хүлээгдэж буй: давхардал ${b.duplicates.length}, зөрчил ${b.conflicts.length}, санал ${b.pending.length}`)
    if (command === 'check') { if (b.errors.length) throw new Error(b.errors.join('\n')); return }
    console.log(`Өөрчлөлт: ${publish(b, today()).length}`)
    writeFileSync('docs/DATA_COVERAGE.md', coverageReport())
    return
  }
  if (command === 'import' && arg) {
    const input = readFileSync(resolve(arg), 'utf8')
    const rows: Record<string, unknown>[] = arg.endsWith('.json') ? JSON.parse(input) : parseCsv(input)
    const items = rows.map((r, i) => toSubmission(r, i + 2))
    const out = `data/submissions/${slugify(basename(arg).replace(/\.\w+$/, ''))}.json`
    writeJson(out, items)
    return console.log(`${items.length} санал → ${out}. Нийтлэхийн тулд data/review/decisions.json-д {"action":"approve"} нэмнэ.`)
  }
  if (command === 'export') {
    const out = arg ?? 'data/export.csv'
    const rows = published().map((v) => ({
      ...v, types: v.types.join(';'), lat: v.location?.value.lat, lng: v.location?.value.lng,
      ...Object.fromEntries((['address', 'phone', 'email', 'website', 'openingHours', 'capacity'] as const).map((k) => [k, v[k]?.value])),
      source: v.listing.source, status: v.listing.status, checkedAt: v.listing.checkedAt,
    }))
    writeFileSync(resolve(out), out.endsWith('.json') ? JSON.stringify(published(), null, 1) : toCsv(rows, COLUMNS))
    return console.log(`${rows.length} газар → ${out} (OSM-ийн хэсэг нь ODbL 1.0: эх сурвалжийг дурд)`)
  }
  if (command === 'stale') {
    const limit = Date.now() - Number(arg ?? 180) * 86_400_000
    const list = published().flatMap((v) => Object.entries(v).flatMap(([field, f]) =>
      f && typeof f === 'object' && 'checkedAt' in f && (!f.checkedAt || Date.parse(f.checkedAt) < limit) ? [`${v.id}\t${field}\t${f.checkedAt ?? 'шалгаагүй'}`] : []))
    return console.log(`${list.length} баримтыг дахин шалгах\n${list.join('\n')}`)
  }
  if (command === 'report') return writeFileSync('docs/DATA_COVERAGE.md', coverageReport())
  throw new Error('Команд: collect | check | build | import <файл> | export [файл] | stale [хоног] | report')
}

if (process.argv[1]?.endsWith('cli.ts')) await main(process.argv.slice(2))
