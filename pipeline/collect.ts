/**
 * 1-р шат — Collect. Зөвхөн нээлттэй лицензтэй эх сурвалж: OpenStreetMap (ODbL 1.0), Wikidata (CC0).
 * Түүхий хуулбарыг data/raw/ дотор хадгална; дараагийн шатууд сүлжээ ашиглахгүй.
 */
import { writeFile } from 'node:fs/promises'

const UA = { 'User-Agent': 'venue-directory-import/1.0' }
/** OSM дээр сумын хилээр зурагдсан ч албан ёсны сум биш (Ногооннуур сумын тосгон). ҮСХ 2025: Баян-Өлгий 13 сум. */
const NOT_A_SOUM = new Set([7305003])

interface Way { type: string; geometry?: { lat: number; lon: number }[] }
interface Element {
  type: string; id: number; lat?: number; lon?: number
  center?: { lat: number; lon: number }
  tags: Record<string, string>
  members?: Way[]
}

async function overpass(query: string, attempt = 1): Promise<{ elements: Element[]; osm3s: { timestamp_osm_base: string } }> {
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', headers: UA, body: new URLSearchParams({ data: `[out:json][timeout:180];${query}` }),
  })
  if ([429, 502, 503, 504].includes(res.status) && attempt < 7) {
    await new Promise((r) => setTimeout(r, attempt * 15_000)) // нийтийн сервер ачаалалтай үед хүлээнэ
    return overpass(query, attempt + 1)
  }
  if (!res.ok) throw new Error(`Overpass ${res.status}`)
  return res.json()
}

/** Хилийн шугамуудыг ray casting-аар шалгана (outer, inner аль аль нь even-odd дүрмээр зөв гарна). */
function contains(area: Element, lat: number, lon: number): boolean {
  let inside = false
  for (const { geometry } of area.members ?? []) {
    if (!geometry) continue
    for (let i = 1; i < geometry.length; i++) {
      const a = geometry[i - 1]
      const b = geometry[i]
      if (a.lat > lat !== b.lat > lat && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) inside = !inside
    }
  }
  return inside
}

/** Талбайн дотор баттай орших цэг: дундаж өргөрөг дээрх хамгийн урт хэрчмийн гол. */
function innerPoint(area: Element): [number, number] {
  const lats = (area.members ?? []).flatMap((m) => m.geometry?.map((g) => g.lat) ?? [])
  const lat = (lats.reduce((a, b) => Math.min(a, b)) + lats.reduce((a, b) => Math.max(a, b))) / 2 + 1e-5
  const cuts: number[] = []
  for (const { geometry = [] } of area.members ?? []) {
    for (let i = 1; i < geometry.length; i++) {
      const a = geometry[i - 1]
      const b = geometry[i]
      if (a.lat > lat !== b.lat > lat) cuts.push(((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon)
    }
  }
  cuts.sort((a, b) => a - b)
  let best = [0, 0]
  for (let i = 1; i < cuts.length; i += 2) if (cuts[i] - cuts[i - 1] > best[1] - best[0]) best = [cuts[i - 1], cuts[i]]
  return [lat, (best[0] + best[1]) / 2]
}

const firstWord = (s: string) => s.split(/\s/)[0]
const unitName = (e: Element) => (e.tags['name:mn'] ?? e.tags.name).replace(/[\p{Script=Mongolian}\u202f]+/gu, '').replace(/\s+(сум|дүүрэг)\s*$/i, '').trim()
/** OSM-ийн бичилтийн зөрүүг ҮСХ-ны албан ёсны нэрэнд тааруулна. Архангайд «Хангай» нэртэй хоёр хил байгаагийн зүүн хойд нь Хайрхан сум. */
const SPELLING: Record<string, string> = { 'Их тамир': 'Ихтамир', Тувшинширээ: 'Түвшинширээ' }
const officialName = (s: Element) => {
  const name = unitName(s)
  return name === 'Хангай' && innerPoint(s)[1] > 100.5 ? 'Хайрхан' : SPELLING[name] ?? name
}
const mn = (a: string, b: string) => a.localeCompare(b, 'mn')
const save = (file: string, data: unknown) => writeFile(new URL(`../data/${file}`, import.meta.url), JSON.stringify(data, null, 1) + '\n')

const AREA = 'area["ISO3166-1"="MN"][admin_level=2]->.m;'
const TAGGED = [
  '"leisure"~"^(stadium|sports_centre|sports_hall|swimming_pool|pitch|track|ice_rink|bowling_alley|golf_course|miniature_golf|amusement_arcade|escape_game|trampoline_park|water_park|park|horse_riding|dance|resort|fitness_centre|playground|bandstand|indoor_play|adult_gaming_centre)$"',
  '"amenity"~"^(theatre|cinema|arts_centre|library|community_centre|events_venue|event_centre|conference_centre|exhibition_centre|nightclub|karaoke_box|music_venue|planetarium|studio|social_centre|internet_cafe|dojo|stage)$"',
  '"tourism"~"^(museum|gallery|theme_park|zoo|aquarium|camp_site|resort)$"',
  '"sport"', '"club"',
  '"building"~"^(stadium|sports_hall|sports_centre|theatre|museum|grandstand|riding_hall)$"',
]
const NAMED =
  'театр|соёлын төв|соёлын ордон|спорт|цэнгэлдэх|стадион|музей|галерей|боулинг|бил+иард|караоке|кино|цирк|номын сан|хурлын|хуримын|event|эвент|e-?sport|gaming|тоглоом|бассейн|арена|arena|палас|ордон|хүрээлэн'
const KEEP = [
  'name', 'name:mn', 'name:en', 'alt_name', 'old_name', 'leisure', 'amenity', 'tourism', 'sport', 'club', 'building', 'shop', 'office', 'highway',
  'route', 'landuse', 'historic', 'website', 'contact:website', 'phone', 'contact:phone', 'email', 'contact:email', 'contact:facebook', 'contact:instagram',
  'opening_hours', 'wheelchair', 'toilets:wheelchair', 'capacity', 'operator', 'addr:street', 'addr:housenumber', 'wikidata', 'disused', 'abandoned',
]

async function collectOsm() {
  const provinces = (await overpass(`${AREA}rel["boundary"="administrative"]["admin_level"="4"](area.m);out geom;`)).elements
  const soums = (await overpass(`${AREA}rel["boundary"="administrative"]["admin_level"="6"](area.m);out geom;`)).elements.filter((e) => !NOT_A_SOUM.has(e.id))
  const tagged = await overpass(`${AREA}(${TAGGED.map((t) => `nwr["name"][${t}](area.m);`).join('')});out center tags;`)
  const named = await overpass(`${AREA}nwr["name"~"(${NAMED})",i](area.m);out center tags;`)

  const items: Record<string, unknown> = {}
  for (const e of [...tagged.elements, ...named.elements]) {
    const { lat, lon } = e.center ?? (e as { lat: number; lon: number })
    if (lat === undefined) continue
    const province = provinces.find((p) => contains(p, lat, lon))
    if (!province) continue // хилийн гаднах цэг
    const region = firstWord(province.tags.name)
    const unit = soums.find((s) => contains(s, lat, lon))
    items[`${e.type}/${e.id}`] = {
      lat: +lat.toFixed(5), lng: +lon.toFixed(5), region,
      ...(unit && { [region === 'Улаанбаатар' ? 'district' : 'soum']: officialName(unit) }),
      tags: Object.fromEntries(KEEP.filter((k) => e.tags[k]).map((k) => [k, e.tags[k]])),
    }
  }
  const retrievedAt = tagged.osm3s.timestamp_osm_base
  await save('raw/osm.json', {
    license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors', retrievedAt,
    items: Object.fromEntries(Object.entries(items).sort(([a], [b]) => a.localeCompare(b))),
  })

  const units = provinces.map((p) => ({ name: firstWord(p.tags.name), soums: [] as string[] })).sort((a, b) => mn(a.name, b.name))
  for (const s of soums) {
    const [lat, lon] = innerPoint(s)
    const province = provinces.find((p) => contains(p, lat, lon))!
    units.find((u) => u.name === firstWord(province.tags.name))!.soums.push(officialName(s))
  }
  units.forEach((u) => u.soums.sort(mn))
  await save('admin.json', { source: 'osm', license: 'ODbL-1.0', retrievedAt, units })
  console.log(`OSM: ${Object.keys(items).length} объект, ${soums.length} сум/дүүрэг`)
}

async function collectWikidata() {
  // музей, театр, цэнгэлдэх, парк, кино, номын сан, спортын байгууламж, соёлын төв, цирк, галерей
  const roots = ['Q33506', 'Q24354', 'Q483110', 'Q22698', 'Q41253', 'Q7075', 'Q1076486', 'Q1329623', 'Q18674739', 'Q1007870'].map((q) => `wd:${q}`).join(' ')
  const query = `SELECT ?i ?mn ?en ?c ?w ?cap WHERE { VALUES ?root { ${roots} } ?i wdt:P17 wd:Q711; wdt:P31/wdt:P279* ?root.
    OPTIONAL{?i rdfs:label ?mn FILTER(lang(?mn)="mn")} OPTIONAL{?i rdfs:label ?en FILTER(lang(?en)="en")}
    OPTIONAL{?i wdt:P625 ?c} OPTIONAL{?i wdt:P856 ?w} OPTIONAL{?i wdt:P1083 ?cap} }`
  const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query), { headers: UA })
  if (!res.ok) throw new Error(`Wikidata ${res.status}`)
  const items: Record<string, unknown> = {}
  for (const b of (await res.json()).results.bindings as Record<string, { value: string }>[]) {
    const point = b.c && /Point\(([\d.]+) ([\d.]+)\)/.exec(b.c.value)
    items[b.i.value.split('/').pop()!] ??= {
      mn: b.mn?.value, en: b.en?.value,
      ...(point && { lat: +(+point[2]).toFixed(5), lng: +(+point[1]).toFixed(5) }),
      website: b.w?.value, capacity: b.cap && Number(b.cap.value),
    }
  }
  await save('raw/wikidata.json', { license: 'CC0-1.0', retrievedAt: new Date().toISOString(), items })
  console.log(`Wikidata: ${Object.keys(items).length} бичлэг`)
}

export async function collect() {
  await collectOsm()
  await collectWikidata()
}
