import type { VenueCategory, VenueType } from '../src/domain/taxonomy'
import type { LayoutId } from '../src/engine/types'

interface CuratedFact { value: unknown; source: string; status: string; note?: string }

export const CHECKED_AT: string
export const legacy: [slug: string, name: string, category: VenueCategory, region: string, source: string, osm: string | null][]
export const fromOsm: [osm: string, category: VenueCategory, name?: string][]
export const facts: Record<string, Record<string, CuratedFact>>
export const deadWebsites: string[]
export const layoutOverrides: Record<string, LayoutId>
export const legacyRefs: Record<string, string>
export const mergedIds: Record<string, string>
export const wikidataLinks: Record<string, string>
export const fromWikidata: [wikidata: string, name: string, types: VenueType[]][]
export const organizations: { id: string; name: string; website: string; venues: string[] }[]
export const featured: string[]
