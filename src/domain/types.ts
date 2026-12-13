import type { LayoutId } from '../engine/types'
import type { VenueCategory, VenueType } from './taxonomy'

export type { VenueCategory, VenueType }

/** Баримтын найдвартай байдал, өсөх дарааллаар. VERIFIED-ийг зөвхөн байгууллага өөрөө баталсан үед олгоно. */
export type FactStatus = 'UNVERIFIED' | 'SOURCED' | 'OFFICIAL' | 'VERIFIED'

export type SourceId =
  | 'osm' | 'steppe-about' | 'wikipedia-stadium' | 'wikipedia-buyant' | 'wikipedia-bukh'
  | 'culture' | 'ministry' | 'ticket' | 'museum' | 'ub' | 'stadium' | 'steppe' | 'loca' | 'tuv'
  | 'wikidata' | 'naadam-law' | 'submission'

export interface DataSource {
  name: string
  /** Нийтийн хуудасгүй эх сурвалжид байхгүй. */
  url?: string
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

/** Бичигдээгүй бол «мэдэгдэхгүй»: ажиллаж байгаа гэж таамаглахгүй. */
export type OperationStatus = 'active' | 'closed' | 'temporarily-closed'

export interface Organization {
  id: string
  name: string
  listing: Provenance
  website?: Fact<string>
}

export interface Venue {
  id: string
  /** MVP 0.1-ийн тоон ID (хадгалсан газрыг шилжүүлэхэд). */
  legacyId?: number
  name: string
  nameEn?: string
  /** Хуучин болон өөр нэр. */
  aliases?: string[]
  osmName?: string
  osmRef?: string
  /** Wikidata Q дугаар. */
  wikidata?: string
  /** types[0]-ийн үндсэн ангилал. */
  category: VenueCategory
  types: VenueType[]
  /** Төрлийг нэр, шошгоор нь дүрмээр тогтоосон; хүн нэг бүрчлэн хянаагүй. */
  autoClassified?: true
  organizationId?: string
  region: string
  soum?: string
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
  facebook?: Fact<string>
  openingHours?: Fact<string>
  operation?: Fact<OperationStatus>
  wheelchair?: Fact<string>
  accessibleToilet?: Fact<string>
  layoutId: LayoutId | null
}
