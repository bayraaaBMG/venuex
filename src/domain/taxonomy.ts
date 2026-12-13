import type { LayoutId } from '../engine/types'

export type VenueGroup = 'sport' | 'culture' | 'entertainment' | 'event' | 'leisure'
export type VenueCategory =
  | 'sport' | 'concert' | 'theatre' | 'culture' | 'library' | 'cinema' | 'museum' | 'event-hall' | 'park' | 'entertainment' | 'resort'

/** [монгол нэр, англи нэр, бүлэг, үндсэн ангилал, анхдагч 3D загвар | null = суудлын зураглал хамаарахгүй] */
type Row = readonly [string, string, VenueGroup, VenueCategory, LayoutId | null]

/** Нэг газар хэд хэдэн дэд ангилалтай байж болно (venue.types). Шинэ төрлийг зөвхөн энд нэмнэ. */
export const venueTypes = {
  stadium: ['Цэнгэлдэх хүрээлэн', 'Stadium', 'sport', 'sport', 'stadium'],
  'basketball-hall': ['Сагсан бөмбөгийн ордон, талбай', 'Basketball', 'sport', 'sport', 'arena'],
  'football-field': ['Хөлбөмбөгийн талбай', 'Football field', 'sport', 'sport', 'stadium'],
  'sports-hall': ['Спортын заал, ордон', 'Sports hall', 'sport', 'sport', 'arena'],
  'wrestling-hall': ['Бөхийн өргөө', 'Wrestling palace', 'sport', 'sport', 'circular'],
  'volleyball-court': ['Волейболын талбай', 'Volleyball', 'sport', 'sport', 'arena'],
  'ice-rink': ['Мөсөн ордон, гулгуур', 'Ice rink', 'sport', 'sport', 'ice-arena'],
  'tennis-court': ['Теннисний талбай', 'Tennis', 'sport', 'sport', null],
  'swimming-pool': ['Усан бассейн', 'Swimming pool', 'sport', 'sport', null],
  billiards: ['Биллиард', 'Billiards', 'sport', 'sport', null],
  bowling: ['Боулинг', 'Bowling', 'sport', 'sport', null],
  golf: ['Гольф', 'Golf', 'sport', 'sport', null],
  equestrian: ['Морин спортын байгууламж', 'Equestrian', 'sport', 'sport', null],
  'motor-sport': ['Автомото спортын талбай', 'Motorsport', 'sport', 'sport', null],
  'sports-complex': ['Спорт цогцолбор', 'Sports complex', 'sport', 'sport', 'arena'],

  theatre: ['Театр', 'Theatre', 'culture', 'theatre', 'theatre'],
  opera: ['Дуурь, балет', 'Opera and ballet', 'culture', 'theatre', 'theatre'],
  'cultural-center': ['Соёлын төв', 'Cultural centre', 'culture', 'culture', 'theatre'],
  'concert-hall': ['Концертын танхим', 'Concert hall', 'culture', 'concert', 'concert'],
  philharmonic: ['Филармони, чуулга', 'Philharmonic', 'culture', 'concert', 'concert'],
  circus: ['Цирк', 'Circus', 'culture', 'concert', 'circular'],
  museum: ['Музей', 'Museum', 'culture', 'museum', 'exhibition'],
  gallery: ['Галерей', 'Gallery', 'culture', 'museum', 'exhibition'],
  'exhibition-hall': ['Үзэсгэлэнгийн танхим', 'Exhibition hall', 'culture', 'museum', 'exhibition'],
  cinema: ['Кино театр', 'Cinema', 'culture', 'cinema', 'cinema'],
  library: ['Номын сан', 'Library', 'culture', 'library', null],
  'arts-center': ['Урлагийн төв', 'Arts centre', 'culture', 'culture', 'exhibition'],

  'vr-center': ['VR төв', 'VR centre', 'entertainment', 'entertainment', null],
  'esports-arena': ['E-sport арена', 'E-sports arena', 'entertainment', 'entertainment', 'esports'],
  'gaming-center': ['PC тоглоомын төв', 'PC gaming', 'entertainment', 'entertainment', null],
  karaoke: ['Караоке', 'Karaoke', 'entertainment', 'entertainment', null],
  'live-music': ['Амьд хөгжмийн клуб', 'Live music club', 'entertainment', 'concert', null],
  'escape-room': ['Escape room', 'Escape room', 'entertainment', 'entertainment', null],
  arcade: ['Тоглоомын автомат', 'Arcade', 'entertainment', 'entertainment', null],
  'kids-play-center': ['Хүүхдийн тоглоомын төв', "Kids' play centre", 'entertainment', 'entertainment', null],
  'trampoline-park': ['Trampoline парк', 'Trampoline park', 'entertainment', 'entertainment', null],
  'theme-park': ['Тоглоомын парк', 'Theme park', 'entertainment', 'park', null],
  'culture-park': ['Соёл амралтын хүрээлэн', 'Culture and recreation park', 'entertainment', 'park', 'outdoor'],
  'water-park': ['Усан парк', 'Water park', 'entertainment', 'park', null],
  park: ['Цэцэрлэгт хүрээлэн', 'Park', 'leisure', 'park', null],
  'entertainment-complex': ['Зугаа цэнгэлийн цогцолбор', 'Entertainment complex', 'entertainment', 'entertainment', null],

  'event-hall': ['Эвент танхим', 'Event hall', 'event', 'event-hall', 'banquet'],
  'wedding-hall': ['Хуримын ордон', 'Wedding palace', 'event', 'event-hall', 'banquet'],
  'meeting-hall': ['Хурлын танхим', 'Meeting hall', 'event', 'event-hall', 'exhibition'],
  'conference-center': ['Бага хурлын төв', 'Conference centre', 'event', 'event-hall', 'exhibition'],
  'convention-center': ['Конвенц төв', 'Convention centre', 'event', 'event-hall', 'exhibition'],
  'exhibition-center': ['Үзэсгэлэн худалдааны төв', 'Exhibition centre', 'event', 'event-hall', 'exhibition'],
  'hotel-event-hall': ['Зочид буудлын эвент танхим', 'Hotel event hall', 'event', 'event-hall', 'banquet'],
  'training-hall': ['Сургалтын танхим', 'Training hall', 'event', 'event-hall', 'exhibition'],
  studio: ['Студи', 'Studio', 'event', 'event-hall', null],
  'outdoor-venue': ['Гадаа арга хэмжээний талбай', 'Outdoor venue', 'event', 'event-hall', 'outdoor'],

  resort: ['Амралт, жуулчны бааз', 'Resort, tourist camp', 'leisure', 'resort', null],
} as const satisfies Record<string, Row>

export type VenueType = keyof typeof venueTypes
export const venueTypeIds = Object.keys(venueTypes) as VenueType[]
export const typeLabel = (t: VenueType): string => venueTypes[t][0]
export const categoryOf = (t: VenueType): VenueCategory => venueTypes[t][3]
export const layoutOf = (t: VenueType): LayoutId | null => venueTypes[t][4]
export const groupLabels: Record<VenueGroup, string> = {
  sport: 'Спорт', culture: 'Соёл урлаг', entertainment: 'Энтертайнмент', event: 'Эвент, үйлчилгээ', leisure: 'Амралт, чөлөөт цаг',
}
