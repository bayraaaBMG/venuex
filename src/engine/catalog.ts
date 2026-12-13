import type { LayoutId } from './types'

/** Нэрсийг тусад нь барина: жагсаалт харуулахын тулд танхимуудыг байгуулах шаардлагагүй. */
export const layoutNames: Record<LayoutId, string> = {
  theatre: 'Театр',
  concert: 'Концертын танхим',
  arena: 'Спортын арена',
  'ice-arena': 'Мөсөн арена',
  stadium: 'Цэнгэлдэх хүрээлэн',
  cinema: 'Кино танхим',
  outdoor: 'Задгай тайз',
  banquet: 'Хурим, хүлээн авалтын танхим',
  exhibition: 'Үзэсгэлэн, лекцийн танхим',
  circular: 'Дугуй арена',
  esports: 'E-sport арена',
  'ug-arena': 'UG Arena, туршилтын загвар',
  rtsnk: 'РЦНК, туршилтын загвар',
  'tuv-tsengeldekh': 'Төв цэнгэлдэх, туршилтын загвар',
}

/** Тодорхой газрын нэр дээрх туршилтын загварууд. */
export const pilotLayouts: readonly LayoutId[] = ['ug-arena', 'rtsnk', 'tuv-tsengeldekh']
