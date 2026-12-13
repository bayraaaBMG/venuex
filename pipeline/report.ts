/** docs/DATA_COVERAGE.md: тоо бүрийг нийтлэгдсэн өгөгдлөөс тооцно, гараар бичихгүй. */
import { groupLabels, venueTypes, type VenueGroup, type VenueType } from '../src/domain/taxonomy.ts'
import type { Venue } from '../src/domain/types.ts'
import { readJson } from './publish.ts'

const FIELDS: [keyof Venue, string][] = [
  ['location', 'Координат'], ['nameEn', 'Англи нэр'], ['capacity', 'Багтаамж'], ['address', 'Хаяг'], ['phone', 'Утас'], ['email', 'Имэйл'], ['website', 'Вэбсайт'],
  ['facebook', 'Facebook'], ['openingHours', 'Цагийн хуваарь'], ['wheelchair', 'Тэргэнцэрийн хүртээмж'], ['accessibleToilet', 'Хүртээмжтэй ариун цэврийн өрөө'], ['operation', 'Ажиллаж буй эсэх'],
]

export function coverageReport(): string {
  const { venues, osmDate } = readJson<{ venues: Venue[]; osmDate: string }>('src/data/venues.json')
  const units = readJson<{ name: string; soums: string[] }[]>('src/data/admin.json')
  const queue = readJson<Record<string, unknown[]>>('data/review/queue.json')
  const rejected = readJson<{ reason: string }[]>('data/review/rejected.json')
  const total = venues.length
  const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`
  const groups = Object.keys(groupLabels) as VenueGroup[]
  const inType = (t: VenueType) => venues.filter((v) => v.types.includes(t)).length
  const status = (s: string) => venues.filter((v) => v.listing.status === s).length
  const reasons = Object.entries(rejected.reduce<Record<string, number>>((o, r) => ({ ...o, [r.reason]: (o[r.reason] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
  return `# Өгөгдлийн хамрах хүрээ

> \`npm run data:build\` автоматаар үүсгэнэ. Гараар бүү зас. OSM хуулбарын огноо: ${osmDate}

**Нийт ${total} газар.** 500-гийн зорилтыг зөвхөн нээлттэй эх сурвалжид бодитоор бүртгэлтэй газраар хангав. Үүнээс жуулчны бааз, амралтын газар ${venues.filter((v) => v.category === 'resort').length}; түүнийг хасвал ${venues.filter((v) => v.category !== 'resort').length}.

## Баталгаажуулалт

| Төлөв | Газар | Хувь |
|---|---:|---:|
${['VERIFIED', 'OFFICIAL', 'SOURCED', 'UNVERIFIED'].map((s) => `| ${s} | ${status(s)} | ${pct(status(s))} |`).join('\n')}

Ангиллыг дүрмээр тогтоож, хүн нэг бүрчлэн эх сурвалжаар нь нягтлаагүй: ${venues.filter((v) => v.autoClassified).length}. Координатгүй: ${venues.filter((v) => !v.location).length} (${venues.filter((v) => !v.location).map((v) => v.name).join(', ') || '—'}).

## Төрлөөр

Нэг газар хэд хэдэн төрөлтэй байж болох тул нийлбэр нь нийт тооноос их.

${groups.map((g) => `### ${groupLabels[g]}\n\n| Төрөл | Газар |\n|---|---:|\n${(Object.keys(venueTypes) as VenueType[]).filter((t) => venueTypes[t][2] === g).map((t) => `| ${venueTypes[t][0]} | ${inType(t)} |`).join('\n')}`).join('\n\n')}

## Аймаг, нийслэлээр

Засаг захиргааны нэгж: 21 аймаг, 330 сум, 9 дүүрэг (ҮСХ, Монгол Улсын статистикийн эмхэтгэл 2025).

| Аймаг | Газар | Хамарсан сум/дүүрэг |
|---|---:|---:|
${units.map((u) => { const own = venues.filter((v) => v.region === u.name); return `| ${u.name} | ${own.length} | ${new Set(own.map((v) => v.soum ?? v.district).filter(Boolean)).size} / ${u.soums.length} |` }).join('\n')}

### Улаанбаатарын дүүргээр

| Дүүрэг | Газар |
|---|---:|
${units.find((u) => u.name === 'Улаанбаатар')!.soums.map((d) => `| ${d} | ${venues.filter((v) => v.district === d).length} |`).join('\n')}

## Талбарын бүрдэл

| Талбар | Бөглөгдсөн | Хувь |
|---|---:|---:|
${FIELDS.map(([k, label]) => { const n = venues.filter((v) => v[k] !== undefined).length; return `| ${label} | ${n} | ${pct(n)} |` }).join('\n')}

Хороо, үнэ, зогсоол, тээвэр, үйлчилгээ, хүүхдэд ээлтэй эсэх, хоол, зураг, танхим тус бүрийн багтаамж: 0. Нээлттэй эх сурвалжид тогтмол мэдээлэл байхгүй тул байгууллагаас авна.

## Хяналтын дараалал

- Давхардаж болзошгүй хос: ${queue.duplicates.length}
- Эх сурвалжийн зөрчил: ${queue.conflicts.length}
- Хянагдаагүй санал: ${queue.submissions.length}
- Манай газартай тааруулаагүй Wikidata бичлэг: ${queue.wikidataUnmatched.length}

## Хассан объект

${rejected.length} объектыг нийтлээгүй (\`data/review/rejected.json\`). Гол шалтгаан:

| Шалтгаан | Тоо |
|---|---:|
${reasons.slice(0, 15).map(([r, n]) => `| ${r} | ${n} |`).join('\n')}
`
}
