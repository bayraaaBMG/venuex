import type { Venue } from '../../domain/types'
import type { TicketProvider } from './types'

const steppeArena: TicketProvider = {
  mode: 'redirect',
  id: 'steppe-arena',
  name: 'AIC Steppe Arena',
  description: 'Steppe Arena-гийн өөрийн тасалбарын мэдээлэл.',
  homeUrl: 'https://www.steppearena.mn/our-service/ticket-information/',
  bookingUrl: (venue) => (venue.id === 'aic-steppe-arena' ? steppeArena.homeUrl : null),
}

const ticketMn: TicketProvider = {
  mode: 'redirect',
  id: 'ticket-mn',
  name: 'Ticket.mn',
  description: 'Тоглолт, спорт, музей болон бусад үзвэрийн тасалбар.',
  homeUrl: 'https://ticket.mn/',
  // Тухайн газрын шууд холбоосын бүтэц албан ёсоор мэдэгдээгүй тул нүүр хуудас руу шилжүүлнэ.
  bookingUrl: () => ticketMn.homeUrl,
}

/** Нүүр хуудас руу нь л шилжүүлдэг суваг: сайтаас нь хуваарь, үнэ татахгүй (Ticketly-ийн нөхцөл робот хориглодог). */
const site = (id: string, name: string, homeUrl: string, description: string): TicketProvider => ({
  mode: 'redirect', id, name, homeUrl, description, bookingUrl: () => null,
})

/** Дараалал = тэргүүлэх зэрэг: байгууллагын өөрийн суваг эхэнд. */
export const ticketProviders: TicketProvider[] = [
  steppeArena,
  ticketMn,
  site('e-ticket-mn', 'E-ticket.mn', 'https://e-ticket.mn/', 'Арга хэмжээний цахим тасалбар.'),
  site('mticket-mn', 'Mticket.mn', 'https://mticket.mn/', 'Арга хэмжээний цахим тасалбар.'),
  site('ticketly-mn', 'Ticketly.mn', 'https://ticketly.mn/', 'Арга хэмжээний цахим тасалбар.'),
]

export interface BookingLink {
  provider: TicketProvider
  url: string
}

export const bookingLinks = (venue: Pick<Venue, 'id' | 'category'>): BookingLink[] =>
  ticketProviders.flatMap((provider) => {
    const url = provider.bookingUrl(venue)
    return url ? [{ provider, url }] : []
  })
