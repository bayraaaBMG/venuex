/** 5–6-р шат — Review, Publish: хүний шийдвэр, дүрмийг нийлүүлж, шалгаад src/data/ руу нийтэлнэ. Сүлжээ ашиглахгүй. */
import { existsSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { join } from 'node:path'
import * as curation from '../data/curation.mjs'
import { venue as venueSchema } from '../src/domain/schema.ts'
import { categoryOf, layoutOf, type VenueCategory, type VenueType } from '../src/domain/taxonomy.ts'
import type { Fact, FactStatus, Organization, Provenance, SourceId, Venue } from '../src/domain/types.ts'
import type { LayoutId } from '../src/engine/types.ts'
import { findDuplicates, metres, similarity, type Pair } from './dedupe.ts'
import { candidate, cleanName, fold, normalize, typesOf, type Candidate, type RawItem } from './normalize.ts'

export interface Decision {
  action: 'reject' | 'edit' | 'merge' | 'approve' | 'distinct'
  name?: string
  types?: VenueType[]
  /** merge: үлдэх бичлэгийн түлхүүр; distinct: тусдаа гэж баталсан хос. */
  with?: string[]
  operation?: Venue['operation']
  reason?: string
}
interface WikidataItem { mn?: string; en?: string; lat?: number; lng?: number; website?: string; capacity?: number }
interface Submission extends Partial<Omit<Venue, 'types'>> { key: string; name: string; types: VenueType[]; region: string }
interface Conflict { venue: string; field: string; kept: unknown; keptSource: string; other: unknown; otherSource: string }

const file = (path: string) => join(import.meta.dirname, '..', path)
export const readJson = <T>(path: string, fallback?: T): T =>
  fallback !== undefined && !existsSync(file(path)) ? fallback : (JSON.parse(readFileSync(file(path), 'utf8')) as T)
export const writeJson = (path: string, data: unknown) => writeFileSync(file(path), JSON.stringify(data, null, 1) + '\n')

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: '', ы: 'ii', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
}
export const slugify = (s: string) =>
  [...s.toLowerCase()].map((c) => LATIN[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

const RANK: FactStatus[] = ['UNVERIFIED', 'SOURCED', 'OFFICIAL', 'VERIFIED']
/** Илүү найдвартай эх сурвалж ялна; тэнцвэл өмнөх нь үлдэнэ. */
export const strongest = <T>(a: Fact<T> | undefined, b: Fact<T> | undefined): Fact<T> | undefined =>
  !a ? b : !b ? a : RANK.indexOf(b.status) > RANK.indexOf(a.status) ? b : a

const DEFAULT_TYPE: Record<VenueCategory, VenueType> = {
  sport: 'sports-hall', concert: 'concert-hall', theatre: 'theatre', culture: 'cultural-center', library: 'library', cinema: 'cinema',
  museum: 'museum', 'event-hall': 'event-hall', park: 'park', entertainment: 'entertainment-complex', resort: 'resort',
}
/** Гараар заасан ангилалд таарах төрлийг эхэнд, бусдыг нэмэлтээр авна. */
export function curatedTypes(category: VenueCategory, found: VenueType[]): VenueType[] {
  const main = found.find((t) => categoryOf(t) === category) ?? DEFAULT_TYPE[category]
  return [main, ...found.filter((t) => t !== main)]
}

const https = (url: string) => (/^https?:\/\//.test(url) ? url.replace(/^http:/, 'https:') : `https://${url}`)
const dead = new Set(curation.deadWebsites.map((u) => https(u).replace(/\/$/, '')))
const alive = (url: string) => !dead.has(https(url).replace(/\/$/, ''))
const isUrl = (s: string) => URL.canParse(s) && /^https:\/\/[^\s/]+\.[^\s/]+/.test(s)

export function osmFacts(tags: Record<string, string>, checkedAt: string): Partial<Venue> {
  const fact = <T>(value: T): Fact<T> => ({ value, source: 'osm', status: 'SOURCED', checkedAt })
  const out: Partial<Venue> = {}
  const site = tags.website ?? tags['contact:website']
  if (site && alive(site) && isUrl(https(site))) {
    if (/facebook\.com/i.test(site)) out.facebook = fact(https(site))
    else out.website = fact(https(site))
  }
  const fb = tags['contact:facebook']
  if (fb) {
    const url = /facebook\.com|^https?:/.test(fb) ? https(fb) : `https://www.facebook.com/${encodeURIComponent(fb)}`
    if (isUrl(url)) out.facebook = fact(url)
  }
  const phone = (tags.phone ?? tags['contact:phone'])?.split(/[;,]/)[0].trim()
  if (phone && /^\+?[\d\s-]{6,20}$/.test(phone)) out.phone = fact(phone)
  const email = (tags.email ?? tags['contact:email'])?.trim()
  if (email && /^[^\s@]+@[^\s@]+\.[a-z]+$/i.test(email)) out.email = fact(email)
  if (tags.opening_hours) out.openingHours = fact(tags.opening_hours)
  if (/^(yes|limited|no|designated)$/.test(tags.wheelchair ?? '')) out.wheelchair = fact(tags.wheelchair)
  if (/^(yes|limited|no|designated)$/.test(tags['toilets:wheelchair'] ?? '')) out.accessibleToilet = fact(tags['toilets:wheelchair'])
  if (/^\d+$/.test(tags.capacity ?? '') && +tags.capacity > 0) out.capacity = fact(+tags.capacity)
  if (tags['addr:street']) out.address = fact([tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(', '))
  return out
}

type Draft = Omit<Venue, 'id'> & { id?: string; key: string; generic?: boolean }

export function build() {
  const osm = readJson<{ retrievedAt: string; items: Record<string, RawItem> }>('data/raw/osm.json')
  const wikidata = readJson<{ retrievedAt: string; items: Record<string, WikidataItem> }>('data/raw/wikidata.json')
  const admin = readJson<{ units: { name: string; soums: string[] }[] }>('data/admin.json')
  const decisions = readJson<Record<string, Decision>>('data/review/decisions.json', {})
  const ids = readJson<Record<string, string>>('data/ids.json', {})
  const osmDate = osm.retrievedAt.slice(0, 10)
  const wdDate = wikidata.retrievedAt.slice(0, 10)
  const rejected: { ref: string; name: string; reason: string }[] = []
  const conflicts: Conflict[] = []

  const osmListing: Provenance = { source: 'osm', status: 'SOURCED', checkedAt: osmDate }
  const layoutFor = (key: string, types: VenueType[]) => {
    const own = curation.layoutOverrides[key] as LayoutId | undefined
    return own !== undefined ? own : layoutOf(types[0])
  }
  const fromCandidate = (c: Candidate): Draft => ({
    key: c.ref, name: c.name, ...(c.nameEn && { nameEn: c.nameEn }), ...(c.aliases.length && { aliases: c.aliases }),
    osmName: cleanName(c.tags['name:mn'] ?? c.tags.name), osmRef: c.ref,
    ...(/^Q\d+$/.test(c.tags.wikidata ?? '') && { wikidata: c.tags.wikidata }),
    category: categoryOf(c.types[0]), types: c.types, region: c.region,
    ...(c.soum && { soum: c.soum }), ...(c.district && { district: c.district }),
    listing: osmListing, location: { value: { lat: c.lat, lng: c.lng }, source: 'osm', status: 'SOURCED', checkedAt: osmDate },
    ...osmFacts(c.tags, osmDate), layoutId: layoutFor(c.ref, c.types), generic: c.generic,
  })

  // 1. MVP-ийн 36 газар. Дараалал, id тогтмол.
  const drafts: Draft[] = curation.legacy.map(([id, name, category, region, source, ref], legacyId) => {
    const osmRef = ref ?? curation.legacyRefs[id]
    const raw = osmRef ? osm.items[osmRef] : undefined
    const types = curatedTypes(category, typesOf(name, raw?.tags ?? {}))
    const base = raw ? fromCandidate(candidate(osmRef, raw, types)) : undefined
    return {
      ...base, key: id, id, legacyId, name, category: categoryOf(types[0]), types, region,
      // MVP-ийн эх сурвалжийн хуудсанд нэр нь байгааг нэг бүрчлэн нягтлаагүй тул UNVERIFIED. OSM-д олдсон бол SOURCED.
      listing: raw ? osmListing : { source: source as SourceId, status: 'UNVERIFIED', checkedAt: null },
      hintSource: source as SourceId, layoutId: layoutFor(id, types), generic: false,
    }
  })
  const legacyRefs = new Set(drafts.map((d) => d.osmRef))

  // 2. Гараар зөвшөөрсөн OSM объектууд: дүрмийн татгалзал үйлчлэхгүй.
  const approved = new Set<string>(legacyRefs as Set<string>)
  for (const [ref, category, name] of curation.fromOsm) {
    const raw = osm.items[ref]
    if (approved.has(ref)) continue
    approved.add(ref)
    if (!raw) { rejected.push({ ref, name: name ?? ref, reason: 'OSM-аас устсан: гараар шалгах' }); continue }
    const finalName = name ?? cleanName(raw.tags['name:mn'] ?? raw.tags.name)
    const c = candidate(ref, raw, curatedTypes(category, typesOf(finalName, raw.tags)))
    drafts.push({ ...fromCandidate(c), name: name ?? c.name })
  }

  // 3. Дүрмээр ангилсан шинэ объектууд + хүний шийдвэр.
  for (const [ref, raw] of Object.entries(osm.items)) {
    if (approved.has(ref)) continue
    const d = decisions[ref]
    const r = normalize(ref, raw)
    const name = cleanName(raw.tags['name:mn'] ?? raw.tags.name)
    if (d?.action === 'reject') { rejected.push({ ref, name, reason: d.reason ?? 'хянаад татгалзсан' }); continue }
    if (!r.ok) { rejected.push({ ref, name, reason: r.reason }); continue }
    const c = { ...r.candidate, ...(d?.name && { name: d.name }), ...(d?.types && { types: d.types }) }
    drafts.push({ ...fromCandidate(c), ...(d?.action !== 'edit' && { autoClassified: true as const }), ...(d?.operation && { operation: d.operation }) })
  }

  // 4. Wikidata: танигдсан газрыг баяжуулна; шинээр нэмэх нь зөвхөн гараар баталсан жагсаалтаар.
  const byKey = () => new Map(drafts.map((d) => [d.key, d]))
  const links = curation.wikidataLinks
  const adopted = new Map(curation.fromWikidata.map((x) => [x[0], x]))
  const unmatched: { id: string; name: string; lat?: number; lng?: number }[] = []
  let index = byKey()
  for (const [q, w] of Object.entries(wikidata.items)) {
    const fact = <T>(value: T): Fact<T> => ({ value, source: 'wikidata', status: 'SOURCED', checkedAt: wdDate })
    const point = w.lat !== undefined && w.lng !== undefined ? { lat: w.lat, lng: w.lng } : undefined
    let hit = index.get(links[q]) ?? drafts.find((d) => d.wikidata === q)
    if (!hit && point) {
      hit = drafts
        .filter((d) => d.location && metres(d.location.value, point) < 300)
        .map((d) => ({ d, s: Math.max(...[w.mn, w.en].filter(Boolean).flatMap((n) => [d.name, d.nameEn ?? '', d.osmName ?? '', ...(d.aliases ?? [])].map((m) => similarity(n!, m)))) }))
        .filter((x) => x.s >= 0.75).sort((a, b) => b.s - a.s)[0]?.d
    }
    const extra = adopted.get(q)
    if (!hit && extra && point) {
      const near = Object.values(osm.items).map((o) => ({ o, m: metres(o, point) })).sort((a, b) => a.m - b.m)[0]
      const [, name, types] = extra
      drafts.push({
        key: `wikidata/${q}`, name, ...(w.en && { nameEn: w.en }), wikidata: q, category: categoryOf(types[0]), types,
        // Засаг захиргааны нэгжийг хамгийн ойрын хил шалгасан OSM объектоос авна.
        region: near.o.region, ...(near.o.soum && { soum: near.o.soum }), ...(near.o.district && { district: near.o.district }),
        listing: { source: 'wikidata', status: 'SOURCED', checkedAt: wdDate }, location: fact(point),
        ...(w.website && alive(w.website) && { website: fact(https(w.website)) }), ...(w.capacity && { capacity: fact(w.capacity) }),
        layoutId: layoutFor(q, types),
      })
      index = byKey()
      continue
    }
    if (!hit) { unmatched.push({ id: q, name: w.mn ?? w.en ?? q, ...point }); continue }
    hit.wikidata ??= q
    if (w.en) hit.nameEn ??= w.en
    if (point) {
      if (!hit.location) {
        hit.location = fact(point)
        if (hit.listing.status === 'UNVERIFIED') hit.listing = { source: 'wikidata', status: 'SOURCED', checkedAt: wdDate }
        const near = Object.values(osm.items).map((o) => ({ o, m: metres(o, point) })).sort((a, b) => a.m - b.m)[0]
        if (near.o.region === hit.region) { if (near.o.soum) hit.soum = near.o.soum; if (near.o.district) hit.district = near.o.district }
      } else {
        const gap = Math.round(metres(hit.location.value, point))
        if (gap > 500) conflicts.push({ venue: hit.key, field: 'location', kept: hit.location.value, keptSource: hit.location.source, other: { ...point, gap }, otherSource: 'wikidata' })
      }
    }
    if (w.website && alive(w.website)) hit.website ??= fact(https(w.website))
    if (w.capacity) {
      const curated = curation.facts[hit.key]?.capacity as Fact<number> | undefined
      const kept = curated ?? hit.capacity
      if (kept && kept.value !== w.capacity) conflicts.push({ venue: hit.key, field: 'capacity', kept: kept.value, keptSource: kept.source, other: w.capacity, otherSource: 'wikidata' })
      hit.capacity = strongest(hit.capacity, fact(w.capacity))
    }
  }

  // 5. Хүн шалгасан баримт бүхнээс давуу.
  for (const d of drafts) {
    const own = curation.facts[d.key]
    for (const [k, f] of Object.entries(own ?? {})) Object.assign(d, { [k]: { ...f, checkedAt: curation.CHECKED_AT } })
  }

  // 6. CSV/JSON-оор ирсэн санал: зөвхөн 'approve' шийдвэртэй нь, үргэлж UNVERIFIED төлөвөөр.
  const pending: { key: string; name: string }[] = []
  for (const f of existsSync(file('data/submissions/')) ? readdirSync(file('data/submissions/')).filter((n) => n.endsWith('.json')).sort() : []) {
    for (const s of readJson<Submission[]>(`data/submissions/${f}`)) {
      if (decisions[s.key]?.action !== 'approve') { if (decisions[s.key]?.action !== 'reject') pending.push({ key: s.key, name: s.name }); continue }
      drafts.push({
        ...s, category: categoryOf(s.types[0]), listing: { source: 'submission', status: 'UNVERIFIED', checkedAt: null },
        layoutId: layoutFor(s.key, s.types),
      } as Draft)
    }
  }

  // 7. Давхардал: тодорхойг нь нэгтгэж, эргэлзээтэйг хүнд үлдээнэ.
  const places = () => drafts.map((d) => ({ key: d.key, name: d.name, nameEn: d.nameEn, aliases: d.aliases, types: d.types, ...d.location?.value }))
  const order = new Map(drafts.map((d, i) => [d.key, i]))
  const merged: { kept: string; dropped: string; reason: string }[] = []
  const drop = (keptKey: string, droppedKey: string, reason: string) => {
    index = byKey()
    const [kept, dropped] = [index.get(keptKey), index.get(droppedKey)]
    if (!kept || !dropped || kept === dropped) return
    for (const t of dropped.types) if (!kept.types.includes(t)) kept.types = [...kept.types, t]
    for (const [k, v] of Object.entries(dropped)) if ((kept as unknown as Record<string, unknown>)[k] === undefined && !['autoClassified', 'legacyId', 'id'].includes(k)) Object.assign(kept, { [k]: v })
    const alias = [dropped.name, ...(dropped.aliases ?? [])].filter((a) => fold(a) !== fold(kept.name))
    if (alias.length) kept.aliases = [...new Set([...(kept.aliases ?? []), ...alias])]
    drafts.splice(drafts.indexOf(dropped), 1)
    merged.push({ kept: keptKey, dropped: droppedKey, reason })
  }
  for (const [key, d] of Object.entries(decisions)) if (d.action === 'merge') drop(d.with![0], key, d.reason ?? 'хүн нэгтгэсэн')
  for (const p of findDuplicates(places()).merge) {
    if (decisions[p.b]?.with?.includes(p.a) || decisions[p.a]?.with?.includes(p.b)) continue
    const [kept, dropped] = order.get(p.a)! <= order.get(p.b)! ? [p.a, p.b] : [p.b, p.a]
    drop(kept, dropped, `${p.reason} (${p.distance} м)`)
  }
  const isDistinct = (p: Pair) => decisions[p.a]?.with?.includes(p.b) || decisions[p.b]?.with?.includes(p.a)
  // Өмнө нь хоёуланг нь хүн тусад нь зөвшөөрсөн хосыг дахин асуухгүй.
  const known = (k: string) => approved.has(k) || index.get(k)?.legacyId !== undefined
  index = byKey()
  const duplicates = findDuplicates(places()).review.filter((p) => !isDistinct(p) && !(known(p.a) && known(p.b)))

  // 8. Ижил, ерөнхий нэрийг байршлаар ялгаж, id олгоно.
  const count = new Map<string, number>()
  const tally = () => { count.clear(); for (const d of drafts) count.set(fold(d.name), (count.get(fold(d.name)) ?? 0) + 1) }
  tally()
  const published = new Map(readJson<{ venues: Venue[] }>('src/data/venues.json').venues.map((v) => [v.id, v]))
  for (const d of drafts) {
    const previous = ids[d.key] && published.get(ids[d.key])
    if (d.legacyId !== undefined) continue
    if (previous && approved.has(d.key)) { d.name = previous.name; continue } // нийтлэгдсэн нэрийг тогтвортой хадгална
    if (d.generic || count.get(fold(d.name))! > 1) d.name = `${d.name} (${d.soum ? `${d.region}, ${d.soum}` : d.district ? `${d.region}, ${d.district}` : d.region})`
  }
  tally()
  const used = new Set(Object.values(ids))
  for (const d of drafts) {
    let id = ids[d.key]
    if (!id) {
      const base = slugify(d.name) || slugify(d.key)
      id = used.has(base) ? `${base}-${d.key.split('/').pop()!.toLowerCase()}` : base
      ids[d.key] = id
      used.add(id)
    }
    d.id = id
  }

  const organizations: Organization[] = curation.organizations.map((o) => {
    for (const key of o.venues) {
      const d = drafts.find((x) => x.key === key || x.id === key)
      if (d) d.organizationId = o.id
    }
    // Салбаруудыг нэр, брэндээр нь холбосон: байгууллага баталгаажуулаагүй.
    return { id: o.id, name: o.name, listing: { source: 'osm', status: 'UNVERIFIED', checkedAt: null }, website: { value: o.website, source: 'wikidata', status: 'SOURCED', checkedAt: wdDate } }
  })

  const venues = drafts.map((d) => {
    const { key: _key, generic: _generic, id, legacyId, name, ...rest } = d
    void _key; void _generic
    return JSON.parse(JSON.stringify({ id, legacyId, name, ...rest })) as Venue
  })
  const errors = venues.flatMap((v) => {
    const r = venueSchema.safeParse(v)
    return r.success ? [] : [`${v.id}: ${r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`]
  })
  const units = new Map(admin.units.map((u) => [u.name, new Set(u.soums)]))
  for (const v of venues) {
    if (!units.has(v.region)) errors.push(`${v.id}: бүртгэлгүй аймаг ${v.region}`)
    for (const unit of [v.soum, v.district]) if (unit && !units.get(v.region)?.has(unit)) errors.push(`${v.id}: ${v.region}-д ${unit} байхгүй`)
  }
  if (new Set(venues.map((v) => v.id)).size !== venues.length) errors.push('id давхардсан')
  const live = new Set(venues.map((v) => v.id))
  const redirects: Record<string, string> = { ...curation.mergedIds }
  for (const m of merged) if (ids[m.dropped] && ids[m.kept] && !live.has(ids[m.dropped])) redirects[ids[m.dropped]] = ids[m.kept]
  for (const id of published.keys()) if (!live.has(id) && !redirects[id]) errors.push(`${id}: нийтлэгдсэн газар алга болж байна; mergedIds-д шилжүүлэг заа`)

  return { osmDate, admin, venues, organizations, redirects, ids, rejected, merged, duplicates, conflicts, unmatched, pending, errors, published }
}

export type Build = ReturnType<typeof build>

const HISTORY_IGNORES = new Set(['listing', 'location', 'layoutId'])
/** Нийтлэгдсэн өмнөх хувилбартай харьцуулсан өөрчлөлтийн түүх. */
export function changes(before: Map<string, Venue>, after: Venue[], date: string) {
  const out: { date: string; id: string; change: 'created' | 'updated' | 'removed'; fields?: string[] }[] = []
  const strip = (f: unknown) => (f && typeof f === 'object' && 'checkedAt' in f ? { ...f, checkedAt: 0 } : f)
  for (const v of after) {
    const old = before.get(v.id)
    if (!old) { out.push({ date, id: v.id, change: 'created' }); continue }
    const keys = new Set([...Object.keys(old), ...Object.keys(v)])
    const fields = [...keys].filter((k) => !HISTORY_IGNORES.has(k) && JSON.stringify(strip(old[k as keyof Venue])) !== JSON.stringify(strip(v[k as keyof Venue])))
    if (fields.length) out.push({ date, id: v.id, change: 'updated', fields })
  }
  const live = new Set(after.map((v) => v.id))
  for (const id of before.keys()) if (!live.has(id)) out.push({ date, id, change: 'removed' })
  return out
}

/** Нүүр хуудсанд хэрэгтэй багахан хураангуй: бүтэн лавлахыг эхний ачаалалд оруулахгүй. */
export function summary(b: Build) {
  const tally = <K extends string>(list: K[]) => Object.fromEntries([...new Set(list)].map((k) => [k, list.filter((x) => x === k).length])) as Record<K, number>
  return {
    total: b.venues.length,
    located: b.venues.filter((v) => v.location).length,
    byCategory: tally(b.venues.map((v) => v.category)),
    byRegion: tally(b.venues.map((v) => v.region)),
    soums: new Set(b.venues.filter((v) => v.soum).map((v) => `${v.region}/${v.soum}`)).size,
    withHall: b.venues.filter((v) => v.layoutId).length,
    legacyIds: curation.legacy.map(([id]) => id),
    featured: curation.featured.map((id) => {
      const { name, category, types, region, soum, district, listing, layoutId } = b.venues.find((v) => v.id === id)!
      return { id, name, category, types, region, soum, district, listing, layoutId }
    }),
  }
}

export function publish(b: Build, date: string) {
  if (b.errors.length) throw new Error(`Нийтэлсэнгүй, ${b.errors.length} алдаа:\n${b.errors.join('\n')}`)
  const log = changes(b.published, b.venues, date)
  writeJson('data/ids.json', b.ids)
  writeJson('src/data/venues.json', { osmDate: b.osmDate, organizations: b.organizations, redirects: b.redirects, venues: b.venues })
  writeJson('src/data/summary.json', summary(b))
  writeJson('src/data/admin.json', b.admin.units)
  writeJson('data/review/queue.json', {
    duplicates: b.duplicates, conflicts: b.conflicts, submissions: b.pending, wikidataUnmatched: b.unmatched,
    unlocated: b.venues.filter((v) => !v.location).map((v) => v.id),
    unverified: b.venues.filter((v) => v.listing.status === 'UNVERIFIED').map((v) => v.id),
  })
  writeJson('data/review/rejected.json', b.rejected)
  writeJson('data/review/merged.json', b.merged)
  if (log.length) appendFileSync(file('data/history.jsonl'), log.map((l) => JSON.stringify(l)).join('\n') + '\n')
  return log
}
