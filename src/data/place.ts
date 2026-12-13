import type { Venue } from '../domain/types'

export const placeName = (v: Venue) => [v.region, v.district && `${v.district} дүүрэг`].filter(Boolean).join(', ')
