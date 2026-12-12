/**
 * OpenStreetMap-аас curation.mjs-д заасан объектуудыг татаж data/osm-snapshot.json үүсгэнэ.
 * Ажиллуулах: npm run data:import   (гараар, ховор; CI болон build үед ажиллуулахгүй)
 * Өгөгдлийн лиценз: ODbL 1.0, © OpenStreetMap contributors.
 */
import { writeFile } from 'node:fs/promises'
import { fromOsm, legacy } from '../data/curation.mjs'

const ENDPOINT = 'https://overpass-api.de/api/interpreter'
const KEEP_TAGS = ['name', 'name:mn', 'name:en', 'website', 'contact:website', 'wheelchair', 'capacity']

async function overpass(query, attempt = 1) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'User-Agent': 'venue-directory-import/1.0' },
    body: new URLSearchParams({ data: `[out:json][timeout:120];${query}` }),
  })
  if ([429, 502, 503, 504].includes(res.status) && attempt < 6) {
    await new Promise((r) => setTimeout(r, attempt * 15_000)) // нийтийн сервер ачаалалтай үед хүлээнэ
    return overpass(query, attempt + 1)
  }
  if (!res.ok) throw new Error(`Overpass ${res.status}`)
  return res.json()
}

/** Замуудын цэгийг ray casting-аар шалгана (outer/inner аль аль нь even-odd дүрмээр зөв гарна). */
function contains(relation, lat, lon) {
  let inside = false
  for (const m of relation.members) {
    if (m.type !== 'way' || !m.geometry) continue
    for (let i = 1; i < m.geometry.length; i++) {
      const a = m.geometry[i - 1]
      const b = m.geometry[i]
      if (a.lat > lat !== b.lat > lat && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) inside = !inside
    }
  }
  return inside
}

const firstWord = (name) => name.split(/\s/)[0]
const refs = [...new Set([...legacy.map((v) => v[5]).filter(Boolean), ...fromOsm.map((v) => v[0])])]
const ids = (type) => refs.filter((r) => r.startsWith(type + '/')).map((r) => r.split('/')[1]).join(',')

const objects = await overpass(`(node(id:${ids('node')});way(id:${ids('way')});rel(id:${ids('relation')}););out center tags;`)
const provinces = await overpass('area["ISO3166-1"="MN"][admin_level=2]->.m;rel["boundary"="administrative"]["admin_level"="4"](area.m);out geom;')
const districts = await overpass('area["ISO3166-2"="MN-1"]->.a;rel["boundary"="administrative"]["admin_level"="6"]["name"](area.a);out geom;')

const items = {}
for (const e of objects.elements) {
  const { lat, lon } = e.center ?? e
  const province = provinces.elements.find((p) => contains(p, lat, lon))
  if (!province) throw new Error(`Аймаг тодорхойгүй: ${e.type}/${e.id}`)
  const region = firstWord(province.tags.name)
  const district = region === 'Улаанбаатар' ? districts.elements.find((d) => contains(d, lat, lon)) : undefined
  items[`${e.type}/${e.id}`] = {
    lat: +lat.toFixed(5),
    lng: +lon.toFixed(5),
    region,
    ...(district && { district: firstWord(district.tags.name) }),
    tags: Object.fromEntries(KEEP_TAGS.filter((k) => e.tags[k]).map((k) => [k, e.tags[k]])),
  }
}
const missing = refs.filter((r) => !items[r]?.tags.name)
if (missing.length) throw new Error(`OSM-д олдсонгүй эсвэл нэргүй: ${missing.join(', ')}`)

await writeFile(
  new URL('../data/osm-snapshot.json', import.meta.url),
  JSON.stringify(
    {
      license: 'ODbL-1.0',
      attribution: '© OpenStreetMap contributors',
      retrievedAt: objects.osm3s.timestamp_osm_base,
      regions: provinces.elements.map((p) => firstWord(p.tags.name)).sort((a, b) => a.localeCompare(b, 'mn')),
      districts: districts.elements.map((d) => firstWord(d.tags.name)).sort((a, b) => a.localeCompare(b, 'mn')),
      items: Object.fromEntries(Object.entries(items).sort(([a], [b]) => a.localeCompare(b))),
    },
    null,
    1,
  ) + '\n',
)
console.log(`${Object.keys(items).length} объект, ${provinces.elements.length} аймаг/нийслэл, ${districts.elements.length} дүүрэг`)
