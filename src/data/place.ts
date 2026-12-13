import type { Venue } from '../domain/types'

export const placeName = (v: Pick<Venue, 'region' | 'soum' | 'district'>) =>
  [v.region, v.district && `${v.district} дүүрэг`, v.soum && `${v.soum} сум`].filter(Boolean).join(', ')
