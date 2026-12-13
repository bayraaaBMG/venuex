import type { Venue } from '../../domain/types'

/**
 * Тасалбарын платформын adapter.
 *
 * Phase 1-д бүх adapter `redirect` төрөлтэй: зөвхөн албан ёсны хуудас руу шилжүүлнэ.
 * `live` төрлийг зөвхөн бичгээр байгуулсан гэрээ, албан ёсны API эрхтэй үед хэрэгжүүлнэ.
 * Ингэснээр UI код бодит цагийн мэдээлэл байхгүйг төрлийн түвшинд мэдэж, хуурамч утга харуулах боломжгүй болно.
 */
interface TicketProviderBase {
  id: string
  name: string
  description: string
  homeUrl: string
  /** Тухайн газрын албан ёсны захиалгын хуудас; хамаарахгүй бол null. */
  bookingUrl(venue: Pick<Venue, 'id' | 'category'>): string | null
}

export interface RedirectProvider extends TicketProviderBase {
  mode: 'redirect'
}

export type SeatAvailability = 'available' | 'held' | 'sold'

export interface SeatHold {
  id: string
  seatIds: string[]
  expiresAt: string
}

export interface LiveProvider extends TicketProviderBase {
  mode: 'live'
  /** Гэрээ/зөвшөөрлийн лавлагаа: хоосон байж болохгүй. */
  agreementRef: string
  getAvailability(sessionId: string): Promise<{ asOf: string; seats: Record<string, SeatAvailability>; prices: Record<string, number> }>
  /** Давхар борлуулалтаас хамгаалахын тулд idempotencyKey заавал шаардана. */
  holdSeats(sessionId: string, seatIds: string[], idempotencyKey: string): Promise<SeatHold>
  releaseHold(holdId: string): Promise<void>
  createOrder(holdId: string, idempotencyKey: string): Promise<{ orderId: string; paymentUrl: string }>
  cancelOrder(orderId: string, reason: string): Promise<{ refundStatus: 'none' | 'pending' | 'completed' }>
}

export type TicketProvider = RedirectProvider | LiveProvider
