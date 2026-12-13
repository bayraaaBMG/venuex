import { DomEvent, divIcon, featureGroup, latLngBounds, map as createMap, marker, tileLayer, type Map as LeafletMap } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { placeName } from '../../data/place'
import type { Venue } from '../../domain/types'

/** Тайлын хаягийг код өөрчлөлгүй солих боломжтой (OSMF tile policy-ийн зөвлөмж). Солиход CSP-ийн img-src-ийг мөн шинэчилнэ. */
const TILE_URL = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const CLUSTER_BELOW_ZOOM = 9
const MERGE_PX = 46
const MONGOLIA = latLngBounds([41.5, 87.7], [52.2, 120])

type Placed = Venue & { location: NonNullable<Venue['location']> }
const isPlaced = (v: Venue): v is Placed => !!v.location
const point = (v: Placed): [number, number] => [v.location.value.lat, v.location.value.lng]

/** Leaflet-ийн нимгэн давхарга. Улсын хэмжээнд аймгаар бүлэглэж, ойртоход газар бүрийг харуулна. */
export class VenueMap {
  private map: LeafletMap
  private layer = featureGroup()
  private venues: Placed[] = []
  private selected?: Placed
  private clusteredZoom: number | null = null
  private onOpen: (id: string) => void

  constructor(element: HTMLElement, options: { onOpen: (id: string) => void; onTileError: () => void }) {
    this.onOpen = options.onOpen
    this.map = createMap(element, { scrollWheelZoom: false, maxBounds: MONGOLIA.pad(0.4), minZoom: 4 })
    this.map.fitBounds(MONGOLIA)
    const tiles = tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
    tiles.once('tileerror', options.onTileError)
    tiles.addTo(this.map)
    this.layer.addTo(this.map)
    this.map.on('zoomend', () => this.draw())
    this.map.zoomControl.setPosition('topright')
    // Хуудас гүйлгэхэд саад болохгүй; зураг дээр дарсны дараа хулганы хүрдээр томруулна.
    this.map.on('focus', () => this.map.scrollWheelZoom.enable())
    this.map.on('blur', () => this.map.scrollWheelZoom.disable())
  }

  show(venues: Venue[], selected?: Venue) {
    this.selected = selected && isPlaced(selected) ? selected : undefined
    this.venues = venues.filter(isPlaced)
    if (this.selected && !this.venues.includes(this.selected)) this.venues.push(this.selected)
    this.clusteredZoom = null
    if (this.selected) this.map.setView(point(this.selected), 16, { animate: false })
    else if (this.venues.length) this.map.fitBounds(latLngBounds(this.venues.map(point)), { padding: [36, 36], maxZoom: 15, animate: false })
    this.draw()
  }

  destroy() {
    this.map.remove()
  }

  private draw() {
    const groups = new Map<string, Placed[]>()
    for (const v of this.venues) groups.set(v.region, [...(groups.get(v.region) ?? []), v])
    const cluster = this.map.getZoom() < CLUSTER_BELOW_ZOOM && groups.size > 1
    // Бүлэглэл зумаас хамаарна; дан цэгүүдийг зум солигдоход дахин зурах шаардлагагүй.
    const key = cluster ? this.map.getZoom() : -1
    if (key === this.clusteredZoom) return
    this.clusteredZoom = key
    this.layer.clearLayers()
    if (cluster) for (const { regions, members } of this.mergeOverlapping(groups)) this.addCluster(regions.join(', '), members)
    else for (const v of this.venues) this.addVenue(v)
  }

  /** Дэлгэц дээр давхцах аймгуудыг нэг бүлэг болгоно: хуруугаар зөв цэгийг онох боломжтой байна. */
  private mergeOverlapping(groups: Map<string, Placed[]>) {
    const merged: { regions: string[]; members: Placed[] }[] = []
    const pixel = (members: Placed[]) => this.map.latLngToLayerPoint(latLngBounds(members.map(point)).getCenter())
    for (const [region, members] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
      const near = merged.find((m) => pixel(m.members).distanceTo(pixel(members)) < MERGE_PX)
      if (near) {
        near.regions.push(region)
        near.members.push(...members)
      } else merged.push({ regions: [region], members: [...members] })
    }
    return merged
  }

  private addCluster(regions: string, members: Placed[]) {
    const bounds = latLngBounds(members.map(point))
    const size = 30 + Math.min(18, members.length / 2)
    const label = `${regions}: ${members.length} газар`
    const pin = marker(bounds.getCenter(), {
      icon: divIcon({ className: 'map-pin', html: String(members.length), iconSize: [size, size] }),
      title: label,
    })
      .on('click', () => this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 }))
      .addTo(this.layer)
    // Leaflet `alt`-ыг зөвхөн <img> icon-д тавьдаг тул дэлгэц уншигчийн нэрийг өөрсдөө өгнө.
    pin.getElement()?.setAttribute('aria-label', label)
  }

  private addVenue(venue: Placed) {
    const active = venue === this.selected
    const size = active ? 30 : 24
    const pin = marker(point(venue), {
      icon: divIcon({ className: active ? 'map-pin selected' : 'map-pin', html: '', iconSize: [size, size] }),
      title: venue.name,
      zIndexOffset: active ? 1000 : 0,
    })
      .bindPopup(() => this.popup(venue))
      .addTo(this.layer)
    pin.getElement()?.setAttribute('aria-label', venue.name)
    if (active) pin.openPopup()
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
