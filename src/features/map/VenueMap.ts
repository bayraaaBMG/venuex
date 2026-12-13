import { DomEvent, divIcon, latLngBounds, map as createMap, marker, tileLayer, type Map as LeafletMap, type Marker, type TileLayer } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { placeName } from '../../data/place'
import type { Venue } from '../../domain/types'

/** Тайлын хаягийг код өөрчлөлгүй солих боломжтой (OSMF tile policy-ийн зөвлөмж). Солиход CSP-ийн img-src-ийг мөн шинэчилнэ. */
const TILE_URL = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const MERGE_PX = 46
/** Үүнээс ойрхон зумд давхцсан ч газар бүрийг тусад нь харуулна. */
const SPLIT_ZOOM = 17
const SLICE_MS = 6
const MONGOLIA = latLngBounds([41.5, 87.7], [52.2, 120])

type Placed = Venue & { location: NonNullable<Venue['location']> }
const isPlaced = (v: Venue): v is Placed => !!v.location
const point = (v: Placed): [number, number] => [v.location.value.lat, v.location.value.lng]

/** Дэлгэц дээр давхцах цэгүүд. key нь зургийг гүйлгэхэд өөрчлөгдөхгүй: тэмдэглэгээг дахин үүсгэхгүй. */
interface Cluster { key: string; members: Placed[]; x: number; y: number }

/** Leaflet-ийн нимгэн давхарга: давхцсан цэгийг бүлэглэж, харагдаж буй хэсгийг л DOM-д оруулна. */
export class VenueMap {
  private map: LeafletMap
  private tiles: TileLayer
  private pins = new Map<string, Marker>()
  private venues: Placed[] = []
  private selected?: Placed
  private clusters: { zoom: number; list: Cluster[] } | null = null
  private onOpen: (id: string) => void
  private pending?: ReturnType<typeof setTimeout>

  constructor(element: HTMLElement, options: { onOpen: (id: string) => void; onTileError: () => void }) {
    this.onOpen = options.onOpen
    this.map = createMap(element, { fadeAnimation: false, scrollWheelZoom: false, maxBounds: MONGOLIA.pad(0.4), minZoom: 4 })
    const tiles = tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
    tiles.once('tileerror', options.onTileError)
    this.tiles = tiles
    this.map.on('moveend', () => this.schedule())
    this.map.zoomControl.setPosition('topright')
    // Хуудас гүйлгэхэд саад болохгүй; зураг дээр дарсны дараа хулганы хүрдээр томруулна.
    this.map.on('focus', () => this.map.scrollWheelZoom.enable())
    this.map.on('blur', () => this.map.scrollWheelZoom.disable())
  }

  show(venues: Venue[], selected?: Venue) {
    this.selected = selected && isPlaced(selected) ? selected : undefined
    this.venues = venues.filter(isPlaced)
    if (this.selected && !this.venues.includes(this.selected)) this.venues.push(this.selected)
    this.clusters = null
    for (const pin of this.pins.values()) pin.remove()
    this.pins.clear()
    if (this.selected) this.map.setView(point(this.selected), 16, { animate: false })
    else if (this.venues.length) this.map.fitBounds(latLngBounds(this.venues.map(point)), { padding: [36, 36], maxZoom: 15, animate: false })
    else this.map.fitBounds(MONGOLIA, { animate: false })
    // Байрлал тогтсоны дараа л tile татна: нийтийн серверээс илүү зураг авахгүй.
    if (!this.map.hasLayer(this.tiles)) this.tiles.addTo(this.map)
    this.schedule()
  }

  destroy() {
    clearTimeout(this.pending)
    this.map.remove()
  }

  /** Тэмдэглэгээг дараагийн ээлжинд нэмнэ: дэвсгэр зураг, товшилтыг хүлээлгэхгүй. */
  private schedule() {
    clearTimeout(this.pending)
    this.pending = setTimeout(() => this.draw())
  }

  /** Удаан утсанд нэг урт даалгавар болгохгүйн тулд хэсэг хэсгээр нэмнэ. */
  private addPins(queue: [string, Cluster][]) {
    const start = performance.now()
    while (queue.length) {
      const [key, c] = queue.pop()!
      this.pins.set(key, c.members.length > 1 ? this.addCluster(c) : this.addVenue(c.members[0]))
      if (performance.now() - start > SLICE_MS) break
    }
    if (queue.length) this.pending = setTimeout(() => this.addPins(queue))
  }

  private draw() {
    const zoom = this.map.getZoom()
    if (this.clusters?.zoom !== zoom) this.clusters = { zoom, list: this.cluster(zoom) }
    const view = this.map.getBounds().pad(0.15)
    const visible = new Map(this.clusters.list.filter((c) => view.contains(this.map.unproject([c.x, c.y], zoom))).map((c) => [c.key, c]))
    for (const [key, pin] of this.pins) {
      if (visible.has(key)) continue
      pin.remove()
      this.pins.delete(key)
    }
    const missing = [...visible].filter(([key]) => !this.pins.has(key))
    if (missing.length) this.pending = setTimeout(() => this.addPins(missing))
  }

  /** Пикселийн тороор бүлэглэнэ: хуруугаар зөв цэгийг онох зайтай байна. Олон мянган цэгт ч шугаман хугацаатай. */
  private cluster(zoom: number): Cluster[] {
    const list: Cluster[] = []
    const grid = new Map<string, Cluster[]>()
    const add = (v: Placed, merge: boolean) => {
      const { x, y } = this.map.project(point(v), zoom)
      const [gx, gy] = [Math.floor(x / MERGE_PX), Math.floor(y / MERGE_PX)]
      if (merge) {
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            const near = grid.get(`${gx + i},${gy + j}`)?.find((c) => Math.hypot(c.x - x, c.y - y) < MERGE_PX)
            if (near) { near.members.push(v); return }
          }
        }
      }
      const c = { key: '', members: [v], x, y }
      list.push(c)
      if (merge) grid.set(`${gx},${gy}`, [...(grid.get(`${gx},${gy}`) ?? []), c])
    }
    for (const v of this.venues) add(v, zoom < SPLIT_ZOOM && v !== this.selected)
    for (const c of list) c.key = c.members.length > 1 ? `${zoom}/${c.members[0].id}/${c.members.length}` : c.members[0].id
    return list
  }

  private addCluster({ members, x, y }: Cluster): Marker {
    const bounds = latLngBounds(members.map(point))
    const size = 30 + Math.min(18, members.length / 4)
    const label = `${[...new Set(members.map((v) => v.region))].join(', ')}: ${members.length} газар`
    const pin = marker(this.map.unproject([x, y], this.map.getZoom()), {
      icon: divIcon({ className: 'map-pin', html: String(members.length), iconSize: [size, size] }),
      title: label,
    })
      .on('click', () => this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: SPLIT_ZOOM }))
      .addTo(this.map)
    // Leaflet `alt`-ыг зөвхөн <img> icon-д тавьдаг тул дэлгэц уншигчийн нэрийг өөрсдөө өгнө.
    pin.getElement()?.setAttribute('aria-label', label)
    return pin
  }

  private addVenue(venue: Placed): Marker {
    const active = venue === this.selected
    const size = active ? 30 : 24
    const pin = marker(point(venue), {
      icon: divIcon({ className: active ? 'map-pin selected' : 'map-pin', html: '', iconSize: [size, size] }),
      title: venue.name,
      zIndexOffset: active ? 1000 : 0,
    })
      .bindPopup(() => this.popup(venue))
      .addTo(this.map)
    pin.getElement()?.setAttribute('aria-label', venue.name)
    if (active) pin.openPopup()
    return pin
  }

  /** textContent ашигласнаар өгөгдөл доторх HTML хэзээ ч ажиллахгүй. */
  private popup(venue: Placed): HTMLElement {
    const root = document.createElement('div')
    const name = document.createElement('strong')
    name.textContent = venue.name
    const place = document.createElement('span')
    place.textContent = placeName(venue)
    const link = document.createElement('a')
    link.href = `/venues/${venue.id}`
    link.textContent = 'Дэлгэрэнгүй үзэх'
    link.style.display = 'block'
    DomEvent.on(link, 'click', (e) => {
      DomEvent.preventDefault(e)
      this.onOpen(venue.id)
    })
    root.append(name, place, link)
    return root
  }
}
