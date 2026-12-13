/** 2-р шат — Normalize: түүхий OSM объектыг нэгэн хэлбэрт оруулж, ангилж, хамаарахгүйг шалтгаантай нь хаяна. */
import type { VenueType } from '../src/domain/taxonomy.ts'

export interface RawItem {
  lat: number
  lng: number
  region: string
  soum?: string
  district?: string
  tags: Record<string, string>
}
export interface Candidate {
  ref: string
  name: string
  nameEn?: string
  aliases: string[]
  types: VenueType[]
  region: string
  soum?: string
  district?: string
  lat: number
  lng: number
  tags: Record<string, string>
  /** Нэр нь зөвхөн төрлөө хэлж байна («Соёлын төв»): нийтлэхдээ байршлаар ялгана. */
  generic: boolean
}
export type Normalized = { ok: true; candidate: Candidate } | { ok: false; reason: string }

const no = (reason: string): Normalized => ({ ok: false, reason })

/** Босоо монгол бичиг, хашилт, илүү зайг арилгана. */
export const cleanName = (s: string) =>
  s.replace(/[\p{Script=Mongolian}\u202f]+/gu, ' ').replace(/["“”„«»]/g, '').replace(/\s+/g, ' ').replace(/^[\s/-]+|[\s/-]+$/g, '').trim()

/** Нэрийг харьцуулах хэлбэр: том/жижиг үсэг, ө/о, ү/у, тэмдэгт ялгахгүй. */
export const fold = (s: string) =>
  s.toLowerCase().replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// Дараалал чухал: эхний таарсан нь үндсэн төрөл болно.
const BY_NAME: [RegExp, VenueType][] = [
  [/дуурь/i, 'opera'],
  [/филармони|чуулга/i, 'philharmonic'],
  [/(^|\s)цирк(\s|$|ийн)|circus/i, 'circus'],
  [/кино\s*(т[еэ]атр)?$|кинотеатр|кино т[еэ]а|cinema|movie theat/i, 'cinema'],
  [/театр|theat(re|er)/i, 'theatre'],
  [/соёл(ын|ийн)?\s+(урлагийн\s+)?(төв|ордон|өргөө)|cultur(e|al) (cent|palace)/i, 'cultural-center'],
  [/соёл\s*амралтын\s*хүрээлэн/i, 'culture-park'],
  [/музей|музэй|museum/i, 'museum'],
  [/гал+ерей|gallery/i, 'gallery'],
  [/номын\s*(сан|ордон|өргөө)|library/i, 'library'],
  [/урлагийн төв|art cent/i, 'arts-center'],
  [/бөхийн өргөө/i, 'wrestling-hall'],
  [/цэнгэлдэх|стад[ие]он|stadi(um|on)/i, 'stadium'],
  [/наадмын т[ао]/i, 'outdoor-venue'],
  [/хөл\s*бөмбөг|football|soccer/i, 'football-field'],
  [/сагсан бөмбөг|basketball/i, 'basketball-hall'],
  [/волейбол|volleyball/i, 'volleyball-court'],
  [/боулинг|bowling/i, 'bowling'],
  [/усан парк|water ?park/i, 'water-park'],
  [/усан (спорт|бассейн|сэлэлт)|бассейн|swimming/i, 'swimming-pool'],
  [/мөсөн (ордон|талбай)|\bice (rink|palace|arena)\b/i, 'ice-rink'],
  [/гольф|golf/i, 'golf'],
  [/билл?[ия]+а?рд|биллярд|бильярд|billiard/i, 'billiards'],
  [/(^|[^э])теннис|tennis/i, 'tennis-court'],
  [/морин уралдаан|hippodrome/i, 'equestrian'],
  [/автодром|raceway/i, 'motor-sport'],
  [/e-?sport|кибер арена|cyber ?arena/i, 'esports-arena'],
  [/gam(e|ing)\b|\bpc\b|game cent/i, 'gaming-center'],
  [/караоке|kar[ae]oke/i, 'karaoke'],
  [/escape/i, 'escape-room'],
  [/\bvr\b|virtual reality/i, 'vr-center'],
  [/trampoline|батут/i, 'trampoline-park'],
  [/тоглоомын төв/i, 'kids-play-center'],
  [/хурим|гэрлэх ёслол/i, 'wedding-hall'],
  [/event (hall|cent)|эвент/i, 'event-hall'],
  [/хурлын (танхим|төв)|conference/i, 'conference-center'],
  [/convention/i, 'convention-center'],
  [/студи|\bstudio\b/i, 'studio'],
  [/спорт\w*\s*(цогцолбор|комплекс)|sports? complex/i, 'sports-complex'],
  [/спорт|sport|\barena\b|арена/i, 'sports-hall'],
]

const BY_TAG: Record<string, VenueType> = {
  'leisure=stadium': 'stadium', 'leisure=sports_hall': 'sports-hall', 'leisure=swimming_pool': 'swimming-pool', 'leisure=ice_rink': 'ice-rink',
  'leisure=golf_course': 'golf', 'leisure=bowling_alley': 'bowling', 'leisure=horse_riding': 'equestrian', 'leisure=water_park': 'water-park',
  'leisure=amusement_arcade': 'arcade', 'leisure=park': 'park', 'leisure=resort': 'resort',
  'amenity=theatre': 'theatre', 'amenity=cinema': 'cinema', 'amenity=arts_centre': 'arts-center', 'amenity=library': 'library',
  'amenity=events_venue': 'event-hall', 'amenity=event_centre': 'event-hall', 'amenity=conference_centre': 'conference-center',
  'amenity=exhibition_centre': 'exhibition-center', 'amenity=karaoke_box': 'karaoke', 'amenity=music_venue': 'concert-hall',
  'amenity=internet_cafe': 'gaming-center', 'amenity=studio': 'studio',
  'tourism=museum': 'museum', 'tourism=gallery': 'gallery', 'tourism=theme_park': 'theme-park', 'tourism=camp_site': 'resort', 'tourism=resort': 'resort',
}

/** Байгууламж биш, эсвэл олон нийтийн үзвэр үйлчилгээнд хамаарахгүй объектууд. */
const NOT_VENUE: [RegExp, string][] = [
  [/уурхай|\bmine\b|mining|deposit|gobi gold|copper|\bttz|\bтз\b|railway camp|эрдэнэзам|erdenezam|petro|петро|plant\b|үйлдвэр(?!.*музей)/i, 'уурхай, барилгын кемп'],
  [/худаг|[kh]+udd?ag|гүүр|guur\b|(^|\s)зам(\s|$)|\broad\b|\bway\b|\btrans\b|транс|цооног|талбай гэр|салдаг|junction|split/i, 'зам, худаг, гүүр'],
  [/өвөлжөө|uvuljuu|uvoljoo|зуслан(?!гийн бааз)|zuslan|лагер|\bах\b|ахын|\bakh\b|ahiin|akhiin|ah zus|guanz|'s\b|ch\.?\s?ankhbayar|анхбаяр|малчин|ger$|хөдөө гэр/i, 'хувийн өвөлжөө, зуслан'],
  [/саад\b|\bsaad\b|шийд|зогсоол|уурын зуух|цэргийн анги|\bарmy\b|цэргийн|эмнэлэг|emneleg|сувилал|анагаах|clinic|гудамж|tower\b|телеком|telecom/i, 'өөр төрлийн объект'],
  [/радио|телевиз|\btv\b|\bhd\b|\btv\d|tv$/i, 'телевиз, радио'],
  [/сургууль|сургуулийн|surguul|\bschool\b|цэцэрлэгийн|цэцэрлэг,|цэцэрлэг$|tsetserleg|байрны|байрын|bair|building \d|residence|villa|орон сууц|club ?house/i, 'сургууль, цэцэрлэг, орон сууцны дотоод талбай'],
  [/фитн[еэ]с+|fitness|\bgym\b|жим\b|жем\b|бодибилд|crossfit|dojo|jiu-jitsu/i, 'фитнес (ангиллын хүрээнд ороогүй)'],
  [/дэлгүүр|d[eh]lg[uv]+r|худалдаа(?!ны төв)|store|\bхкк\b|\bххк\b|xxk|банк(?!.*музей)|construction|цонх|кабель|холбоо\b/i, 'худалдаа, компани'],
  [/night ?club|найт клуб|слот/i, 'шөнийн цэнгээн, мөрийтэй тоглоом'],
  [/застав|удирдлагын ордон|захиргааны ордон|удирдалагын|зөвлөлийн ордон|нуордон|ардчил+[аы]+л?ын ордон|хуульчдын|цэцийн ордон|засгийн газрын|настны|эмэгтэйчүүдийн|судлалын|эрдэм шинжилгээ|хүрээлэнгүүд|хааны ордон(?!.*музей)|king palace/i, 'захиргааны болон судалгааны байгууллага'],
  [/кафе|\bcafe\b|хороолол|дээд сургууль/i, 'кафе, сургууль'],
]

/** Төрлийг л хэлдэг үгс: эдгээрийг хасаад юу ч үлдэхгүй бол нэр нь «ерөнхий». */
const GENERIC =
  /соёлын|урлагийн|спортын|спорт|хүүхдийн|аймгийн|сумын|нийтийн|хуримын|төв|ордон|өргөө|заал|зал|талбай|талбайн|ta?lbai|цэнгэлдэх|хүрээлэн|стад[ие]он|сдадион|stadion?|museum|музей|номын|сан|library|central|театр|драмын|хөгжимт|бассейн|усан|парк|park|цэцэрлэгт|караоке|пап|паб|боулинг|биллиард|биллярд|теннис|тоглоомын|togloomi?i?n|togloom|газар|наадмын|naadm?i?i?n?|naadam|баярын|хөл|бөмбөгийн|сагсны|сагсан|сагсний|soccer|field|basketball|court|ger|camp|base|camping|camps?ite|tourist|resort|жуулчны|бааз|баз|амралт|амралтын|амралтын|amralt|juulchin|juulchinii|baaz|кэмп|кемп|кемпинг|цогцолбор|комплекс|gallery|art|sport|complex|studio|студи|шинэ|хуучин|барилга|old|local|кино|интернет|internet|pc|зуны|гэр|spot|site|center|centre|the|of|and/giu

export const isGeneric = (name: string) => fold(name.replace(GENERIC, ' ')).replace(/\d+|\b\p{L}\b/gu, '').trim().length < 3

/** Хүн шалгасан объектод ангиллын дүрмийн үлдсэн хэсгийг л хэрэглэнэ. */
export function typesOf(name: string, tags: Record<string, string>): VenueType[] {
  const both = `${name} ${tags['name:en'] ?? ''}`
  const types = new Set<VenueType>()
  for (const [pattern, type] of BY_NAME) if (pattern.test(both)) types.add(type)
  if (types.has('sports-hall') && types.size > 1) types.delete('sports-hall') // ерөнхий төрлөөс тодорхойг нь илүүд үзнэ
  if (types.has('cinema')) types.delete('theatre')
  if (types.has('opera')) types.delete('theatre')
  if (types.has('culture-park')) types.delete('cultural-center')
  if (types.has('esports-arena')) types.delete('gaming-center')
  if (types.size === 0) {
    const tagged = ['tourism', 'amenity', 'leisure'].map((k) => BY_TAG[`${k}=${tags[k]}`]).find(Boolean)
    if (tagged) types.add(tagged)
  }
  return [...types]
}

export function candidate(ref: string, raw: RawItem, types: VenueType[]): Candidate {
  const { tags } = raw
  const name = cleanName(tags['name:mn'] ?? tags.name)
  const aliases = [tags.name, tags.alt_name, tags.old_name].filter(Boolean).flatMap((s) => s.split(';')).map(cleanName).filter((s) => s && fold(s) !== fold(name))
  return {
    ref, name: name[0].toUpperCase() + name.slice(1), ...(tags['name:en'] && { nameEn: cleanName(tags['name:en']) }),
    aliases: [...new Set(aliases)], types, region: raw.region,
    ...(raw.soum && { soum: raw.soum }), ...(raw.district && { district: raw.district }),
    lat: raw.lat, lng: raw.lng, tags, generic: isGeneric(name),
  }
}

export function normalize(ref: string, raw: RawItem): Normalized {
  const { tags } = raw
  const name = cleanName(tags['name:mn'] ?? tags.name)
  if (name.length < 2) return no('нэр хэт богино')
  if (tags.highway || tags.route || tags.landuse === 'construction') return no('зам, маршрут')
  if (tags.disused === 'yes' || tags.abandoned === 'yes') return no('ашиглалтгүй')
  if (/хуучнаар|хуучин театрын барилга/i.test(name)) return no('хуучин зориулалт')
  if (['place_of_worship', 'hospital', 'police', 'bank', 'courthouse', 'fuel', 'parking', 'childcare', 'kindergarten', 'townhall', 'restaurant', 'cafe', 'public_bath', 'drinking_water', 'university'].includes(tags.amenity)) return no(`amenity=${tags.amenity}`)
  if (tags.shop) return no(`дэлгүүр (${tags.shop})`)
  if (tags.office && !/спорт|соёл/i.test(name)) return no('оффис')
  const both = `${name} ${tags['name:en'] ?? ''}`
  for (const [pattern, reason] of NOT_VENUE) if (pattern.test(name) && !/музей|museum/i.test(name)) return no(reason)

  const types = typesOf(name, tags)
  if (types.length === 0) return no('ангилал тодорхойгүй')
  const [main] = types
  const generic = isGeneric(name)

  if (tags.leisure === 'playground' && main !== 'kids-play-center') return no('гадаа тоглоомын талбай')
  if (tags.leisure === 'pitch' && (generic || main === 'basketball-hall')) return no('нэргүй гадаа талбай')
  if (tags.amenity === 'nightclub' && main !== 'karaoke') return no('шөнийн клуб: амьд хөгжмийн нотолгоогүй')
  if (main === 'park' && (generic || !/парк|park|хүрээлэн|garden|гарден|цэцэрлэг/i.test(name))) return no('нэргүй эсвэл тодорхойгүй ногоон байгууламж')
  if (main === 'resort') {
    if (generic) return no('нэргүй бааз')
    if (!/resort|ресорт|резорт|амралт|amralt|бааз|баз\b|baaz|camp|кэмп|кемп|камп|lodge|жуулч|juulch|рашаан|отог|caravan|караван/i.test(both)) return no('амралтын газар болох нь нэрээр тодорхойгүй')
  }
  // Төрлөөрөө л нэрлэгдсэн арилжааны газрыг олж таних боломжгүй.
  if (generic && ['karaoke', 'gaming-center', 'billiards', 'studio', 'tennis-court', 'kids-play-center', 'arcade'].includes(main)) return no('нэргүй үйлчилгээний газар')

  return { ok: true, candidate: candidate(ref, raw, types) }
}
