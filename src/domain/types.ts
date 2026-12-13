import type { LayoutId } from '../engine/types'

/** Баримтын найдвартай байдал, өсөх дарааллаар. VERIFIED-ийг зөвхөн байгууллага өөрөө баталсан үед олгоно. */
export type FactStatus = 'UNVERIFIED' | 'SOURCED' | 'OFFICIAL' | 'VERIFIED'

export type SourceId =
  | 'osm' | 'steppe-about' | 'wikipedia-stadium' | 'wikipedia-buyant' | 'wikipedia-bukh'
  | 'culture' | 'ministry' | 'ticket' | 'museum' | 'ub' | 'stadium' | 'steppe' | 'loca' | 'tuv'

export interface DataSource {
  name: string
  url: string
  /** Өгөгдлийг ашиглах нөхцөл. */
  license: string
}

export interface Provenance {
  source: SourceId
  status: FactStatus
  /** ISO огноо. null = бие даан шалгаагүй. */
  checkedAt: string | null
}

export interface Fact<T> extends Provenance {
  value: T
  note?: string
}

export type VenueCategory =
  | 'sport' | 'concert' | 'theatre' | 'culture' | 'cinema' | 'museum' | 'event-hall' | 'park' | 'entertainment'

export interface Venue {
  id: string
  /** MVP 0.1-ийн тоон ID (хадгалсан газрыг шилжүүлэхэд). */
  legacyId?: number
  name: string
  osmName?: string
  osmRef?: string
  category: VenueCategory
  region: string
  district?: string
  listing: Provenance
  /** MVP 0.1-д заасан, агуулгыг нь нэг бүрчлэн нягтлаагүй нэмэлт эх сурвалж. */
  hintSource?: SourceId
  location?: Fact<{ lat: number; lng: number }>
  capacity?: Fact<number>
  address?: Fact<string>
  phone?: Fact<string>
  email?: Fact<string>
  website?: Fact<string>
  wheelchair?: Fact<string>
  layoutId: LayoutId | null
}
