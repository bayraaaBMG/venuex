/**
 * Суудлын engine-ийн өгөгдлийн загвар. Three.js, React-аас хамаарахгүй цэвэр TypeScript.
 *
 * Координат: метр. x — баруун, y — дээш, z — тайзнаас үзэгч рүү.
 * yaw (радиан): 0 үед −z чиглэл (тайз) рүү харна; эерэг утга +x тийш эргэнэ.
 */
export type LayoutKind = 'stadium' | 'arena' | 'concert' | 'theatre' | 'cinema' | 'exhibition' | 'banquet' | 'outdoor'
  | 'circular' | 'esports'
/** Ерөнхий 10 загвар, мөсөн арена, гурван туршилтын газар. */
export type LayoutId = LayoutKind | 'ice-arena' | 'ug-arena' | 'rtsnk' | 'tuv-tsengeldekh'

/** DEMO — зохиомол геометр; APPROXIMATE — нийтийн эх сурвалжаас ойролцоолсон; VERIFIED — газар дээрх хэмжилттэй. */
export type ModelStatus = 'DEMO' | 'APPROXIMATE' | 'VERIFIED'
export type SeatCategory = 'vip' | 'standard' | 'economy'

export interface Vec3 {
  x: number
  y: number
  z: number
}

interface RowsShape {
  rows: number
  /** Нэг эгнээний суудал хоорондын зай. */
  seatPitch: number
  /** Эгнээ хоорондын гүн. */
  rowPitch: number
  baseY: number
  /** Эгнээ бүрийн өргөгдөл. */
  rise: number
}

export interface BlockShape extends RowsShape {
  type: 'block'
  /** Эхний эгнээний төв. */
  x: number
  z: number
  yaw?: number
  seatsPerRow: number
  /** Эдгээр дугаартай суудлын дараа гарц гарна. */
  aislesAfter?: number[]
}

/** Эллипс нуман эгнээ. Өнцөг: 0° = +z (тайзны эсрэг тал), 90° = +x. Суудал төв рүү харна. */
export interface ArcShape extends RowsShape {
  type: 'arc'
  cx: number
  cz: number
  rx: number
  rz: number
  fromDeg: number
  toDeg: number
}

/** Дугуй ширээнүүд: row = ширээний дугаар. */
export interface TablesShape {
  type: 'tables'
  tables: { x: number; z: number }[]
  seatsPerTable: number
  radius: number
  baseY: number
}

export type Tier = 'floor' | 'lower' | 'upper' | 'balcony' | 'box'

export interface SectionDef {
  id: string
  /** Давхар, түвшин. Тагт, VIP ложийг ялгана. */
  tier: Tier
  sector: string
  name: string
  category: SeatCategory
  shape: BlockShape | ArcShape | TablesShape
  /** Хүртээмжтэй суудлууд, «эгнээ-суудал» хэлбэрээр. */
  accessible?: string[]
}

export type StructureKind = 'pillar' | 'railing' | 'slab' | 'booth'

/** Харагдац хаах хатуу биет (багана, хашлага, тагтны хавтан). */
export interface StructureBox {
  kind: StructureKind
  label: string
  center: Vec3
  size: Vec3
  yaw?: number
}

export interface Doorway {
  id: string
  label: string
  kind: 'entrance' | 'exit'
  position: Vec3
}

/** Гадаргуугийн зураас, материал. Зөвхөн дүрслэлд нөлөөлнө. */
export type SurfaceLook = 'stage' | 'screen' | 'basketball' | 'ice' | 'football' | 'boxing' | 'ring' | 'mat'

export interface FocusSurface {
  /** plane: босоо тайз/дэлгэц (нэг талаас харна); field: хэвтээ талбай (бүх талаас харна). */
  type: 'plane' | 'field'
  center: Vec3
  width: number
  height: number
  depth: number
  yaw?: number
  look: SurfaceLook
}

/** Нэг арга хэмжээний тайз/талбайн байрлал. Нэг layout олон configuration-тай байж болно. */
export interface EventConfiguration {
  id: string
  name: string
  focusLabel: string
  focus: FocusSurface
  closedSections: string[]
}

export interface VenueLayout {
  id: LayoutId
  kind: LayoutKind
  name: string
  version: number
  status: ModelStatus
  /** APPROXIMATE/VERIFIED төлөвт заавал шаардагдах нотолгоо. */
  evidence?: { sourceUrl: string; checkedAt: string; verifiedBy?: string }
  sections: SectionDef[]
  structures: StructureBox[]
  /** Орц, гарц. Бодит зураглалгүй бол DEMO байрлал. */
  doorways: Doorway[]
  configurations: EventConfiguration[]
}

export interface Seat {
  /** Бүх системд давтагдашгүй: `${layoutId}/${code}`. */
  id: string
  /** Layout дотор давтагдашгүй: `${section}-${row}-${number}`. URL-д ашиглана. */
  code: string
  sector: string
  section: string
  row: number
  number: number
  category: SeatCategory
  accessible: boolean
  /** Хүртээмжтэй суудлын хажуугийн хамтрагчийн суудал. */
  companion: boolean
  position: Vec3
  yaw: number
  eye: Vec3
}
