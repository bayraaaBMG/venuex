/** curation.mjs + osm-snapshot.json → src/data/venues.json. Сүлжээ ашиглахгүй, давтагдах үр дүнтэй. */
import { readFile, writeFile } from 'node:fs/promises'
import { CHECKED_AT, deadWebsites, facts, fromOsm, layoutByCategory, layoutOverrides, legacy } from '../data/curation.mjs'

const osm = JSON.parse(await readFile(new URL('../data/osm-snapshot.json', import.meta.url), 'utf8'))
const osmDate = osm.retrievedAt.slice(0, 10)
const dead = new Set(deadWebsites)

const LATIN = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: '', ы: 'ii', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
}
const slugify = (s) =>
  [...s.toLowerCase()].map((c) => LATIN[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function osmFacts(ref) {
  const o = osm.items[ref]
  if (!o) return {}
  const fact = (value) => ({ value, source: 'osm', status: 'SOURCED', checkedAt: osmDate })
  const out = {
    osmRef: ref,
    osmName: cleanName(o),
    ...(o.district && { district: o.district }),
    location: fact({ lat: o.lat, lng: o.lng }),
  }
  const site = o.tags.website ?? o.tags['contact:website']
  if (site && !dead.has(site)) out.website = fact(site.startsWith('http') ? site.replace('http:', 'https:') : `https://${site}`)
  if (o.tags.wheelchair) out.wheelchair = fact(o.tags.wheelchair)
  return out
}

// Босоо монгол бичгийн хэсгийг нэрнээс салгана (фонтод байхгүй).
const cleanName = (o) =>
  (o.tags['name:mn'] ?? o.tags.name).replace(/[\p{Script=Mongolian}\u202f]+/gu, '').replace(/^["“]|["”]$/g, '').trim()
const capitalise = (s) => s[0].toUpperCase() + s.slice(1)

const layoutFor = (key, category, name) => {
  if (layoutOverrides[key] !== undefined) return layoutOverrides[key]
  if (category === 'sport' && /цэнгэлдэх|стадион/i.test(name)) return 'stadium'
  return layoutByCategory[category]
}

const venues = legacy.map(([id, name, category, region, source, ref], legacyId) => ({
  id, legacyId, name, category, region,
  // MVP-ийн эх сурвалжийн хуудсанд нэр нь байгааг нэг бүрчлэн нягтлаагүй тул UNVERIFIED. OSM-д олдсон бол SOURCED.
  listing: ref
    ? { source: 'osm', status: 'SOURCED', checkedAt: osmDate }
    : { source, status: 'UNVERIFIED', checkedAt: null },
  ...(ref && { hintSource: source }),
  ...(ref && osmFacts(ref)),
  ...Object.fromEntries(Object.entries(facts[id] ?? {}).map(([k, f]) => [k, { ...f, checkedAt: CHECKED_AT }])),
  layoutId: layoutFor(id, category, name),
}))

for (const [ref, category, override] of fromOsm) {
  const o = osm.items[ref]
  const name = override ?? capitalise(cleanName(o))
  venues.push({
    id: '', name, category, region: o.region,
    listing: { source: 'osm', status: 'SOURCED', checkedAt: osmDate },
    ...osmFacts(ref),
    layoutId: layoutFor(ref, category, name),
  })
}

// Ижил нэртэй газруудыг бүсээр нь ялгана: «Соёлын төв» → «Соёлын төв (Увс)».
const count = new Map()
for (const v of venues) count.set(v.name, (count.get(v.name) ?? 0) + 1)
const used = new Set(legacy.map((v) => v[0]))
for (const v of venues) {
  if (v.id) continue
  if (count.get(v.name) > 1) v.name = `${v.name} (${v.region})`
  const base = slugify(v.name)
  v.id = used.has(base) ? `${base}-${v.osmRef.split('/')[1]}` : base
  used.add(v.id)
}

await writeFile(
  new URL('../src/data/venues.json', import.meta.url),
  JSON.stringify({ osmDate, regions: osm.regions, districts: osm.districts, venues }, null, 1) + '\n',
)
console.log(`${venues.length} газар; координаттай ${venues.filter((v) => v.location).length}; вэбсайттай ${venues.filter((v) => v.website).length}`)
