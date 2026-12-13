/**
 * Мэдээллийн сангийн 22 entity-ийн Zod schema. Холбоос, эрхийн бүтэц: docs/DATABASE_SCHEMA.md
 *
 * Phase 1-д хөтчийн bundle-д ОРОХГҮЙ: статик өгөгдлийг тестээр шалгахад ашиглана.
 * Phase 2-т серверийн validation, Firestore converter үүнд тулгуурлана.
 */
import { z } from 'zod'

const id = z.string().min(1).max(128)
const text = z.string().trim().min(1).max(500)
const longText = z.string().trim().max(5000)
const date = z.iso.date()
const timestamp = z.iso.datetime()
const httpsUrl = z.url({ protocol: /^https$/ })
/** Төгрөг: бүхэл тоо. */
const mnt = z.int().nonnegative()
const percentage = z.int().min(0).max(100)
const vec3 = z.object({ x: z.number(), y: z.number(), z: z.number() })
const audit = { createdAt: timestamp, updatedAt: timestamp }

export const factStatus = z.enum(['UNVERIFIED', 'SOURCED', 'OFFICIAL', 'VERIFIED'])
export const modelStatus = z.enum(['DEMO', 'APPROXIMATE', 'VERIFIED'])
export const seatCategory = z.enum(['vip', 'standard', 'economy'])
export const layoutKind = z.enum(['stadium', 'arena', 'concert', 'theatre', 'cinema', 'exhibition', 'banquet', 'outdoor'])
export const venueCategory = z.enum([
  'sport', 'concert', 'theatre', 'culture', 'cinema', 'museum', 'event-hall', 'park', 'entertainment',
])

export const provenance = z
  .object({ source: id, status: factStatus, checkedAt: date.nullable() })
  .refine((p) => p.status === 'UNVERIFIED' || p.checkedAt !== null, {
    message: 'Нягталсан төлөвт шалгасан огноо шаардлагатай',
  })
const fact = <T extends z.ZodType>(value: T) => z.intersection(z.object({ value, note: text.optional() }), provenance)

// Монгол Улсын хилийн хүрээ: өргөрөг, уртраг сольсон алдааг барина.
const coordinates = z.object({ lat: z.number().min(41.5).max(52.2), lng: z.number().min(87.7).max(120) })

export const venue = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  legacyId: z.int().nonnegative().optional(),
  organizationId: id.optional(),
  name: text,
  osmName: text.optional(),
  osmRef: z.string().regex(/^(node|way|relation)\/\d+$/).optional(),
  category: venueCategory,
  region: text,
  district: text.optional(),
  listing: provenance,
  hintSource: id.optional(),
  location: fact(coordinates).optional(),
  address: fact(text).optional(),
  capacity: fact(z.int().positive().max(200_000)).optional(),
  website: fact(httpsUrl).optional(),
  phone: fact(z.string().regex(/^\+?[\d\s-]{6,20}$/)).optional(),
  email: fact(z.email()).optional(),
  wheelchair: fact(z.enum(['yes', 'limited', 'no', 'designated'])).optional(),
  services: fact(z.array(text).min(1).max(50)).optional(),
  parking: fact(z.object({ available: z.boolean(), spaces: z.int().positive().optional() })).optional(),
  layoutId: id.nullable(),
})

const evidence = z.object({ sourceUrl: httpsUrl, checkedAt: date, verifiedBy: id.optional() })
const modelTrust = { status: modelStatus, evidence: evidence.optional() }
/** Хэмжилтгүй загварыг бодит мэт харуулахыг өгөгдлийн түвшинд хориглоно. */
const isHonest = (m: { status: string; evidence?: { verifiedBy?: string } }) =>
  m.status === 'DEMO' || (!!m.evidence && (m.status !== 'VERIFIED' || !!m.evidence.verifiedBy))
const honest = { message: 'APPROXIMATE/VERIFIED төлөвт нотолгоо, VERIFIED-д баталсан этгээд шаардлагатай' }

export const venueModel = z
  .object({
    id, venueId: id,
    format: z.enum(['procedural', 'glb']),
    url: httpsUrl.optional(),
    license: text,
    sizeBytes: z.int().positive().max(25_000_000).optional(),
    ...modelTrust, ...audit,
  })
  .refine((m) => m.format === 'procedural' || !!m.url, { message: 'GLB загварт URL шаардлагатай' })
  .refine(isHonest, honest)

export const venueLayout = z
  .object({
    id, venueId: id.optional(), kind: layoutKind, name: text, version: z.int().positive(),
    seatCount: z.int().nonnegative(), ...modelTrust, ...audit,
  })
  .refine(isHonest, honest)

export const section = z.object({ id, layoutId: id, sector: text, name: text, category: seatCategory, sortOrder: z.int() })

export const seat = z.object({
  id: z.string().regex(/^[^/]+\/[^/]+-\d+-\d+$/),
  code: text,
  sector: text,
  section: id,
  row: z.int().positive(),
  number: z.int().positive(),
  category: seatCategory,
  accessible: z.boolean(),
  position: vec3,
  yaw: z.number(),
  eye: vec3,
})

export const seatView = z.object({
  id, seatId: id, configurationId: id,
  distance: z.number().positive(),
  horizontalAngle: z.number().min(0).max(180).nullable(),
  verticalAngle: z.number().min(-90).max(90),
  angularWidth: z.number().min(0).max(360),
  visible: percentage, blockedByStructure: percentage, blockedByPeople: percentage,
  engineVersion: text,
})

export const panorama = z.object({
  id, venueId: id, seatId: id.optional(), title: text, url: httpsUrl,
  projection: z.literal('equirectangular'), capturedAt: date, author: text, license: text,
  /** Байгууллагын зураг авах, нийтлэх зөвшөөрлийн лавлагаа. */
  consentRef: id,
})

export const event = z.object({
  id, organizationId: id, title: text, description: longText, category: venueCategory,
  ageLimit: z.int().min(0).max(21).optional(), posterUrl: httpsUrl.optional(),
  status: z.enum(['draft', 'published', 'cancelled']), source: provenance, ...audit,
})

export const eventSession = z
  .object({
    id, eventId: id, venueId: id, configurationId: id, startsAt: timestamp, endsAt: timestamp,
    providerId: id.optional(), bookingUrl: httpsUrl.optional(),
    status: z.enum(['scheduled', 'postponed', 'cancelled', 'completed']),
  })
  .refine((s) => Date.parse(s.startsAt) < Date.parse(s.endsAt), { message: 'Дуусах цаг эхлэхээс хойш байх ёстой' })

export const eventConfiguration = z.object({
  id, layoutId: id, name: text, focusLabel: text,
  focus: z.object({
    type: z.enum(['plane', 'field']), center: vec3,
    width: z.number().positive(), height: z.number().nonnegative(), depth: z.number().positive(), yaw: z.number().optional(),
  }),
  closedSections: z.array(id),
})

export const ticketProvider = z
  .object({
    id, name: text, homeUrl: httpsUrl, mode: z.enum(['redirect', 'live']),
    agreementRef: id.optional(), agreementExpiresAt: date.optional(),
  })
  .refine((p) => p.mode === 'redirect' || !!p.agreementRef, { message: 'live горимд гэрээний лавлагаа шаардлагатай' })

export const seatInventory = z.object({
  id, sessionId: id, seatId: id, status: z.enum(['available', 'held', 'sold', 'blocked']),
  price: mnt, providerId: id, asOf: timestamp, version: z.int().nonnegative(),
})

export const reservation = z.object({
  id, sessionId: id, userId: id, seatIds: z.array(id).min(1).max(10),
  status: z.enum(['held', 'converted', 'expired', 'released']),
  idempotencyKey: z.uuid(), expiresAt: timestamp, createdAt: timestamp,
})

export const order = z.object({
  id, reservationId: id, userId: id, providerId: id, providerOrderId: id.optional(),
  total: mnt, currency: z.literal('MNT'),
  status: z.enum(['pending', 'paid', 'cancelled', 'refund_pending', 'refunded']),
  idempotencyKey: z.uuid(), ...audit,
})

export const organization = z.object({
  id, name: text, registrationNumber: z.string().regex(/^\d{7}$/).optional(),
  kind: z.enum(['venue', 'organizer']), verified: z.boolean(), memberIds: z.array(id).max(200), ...audit,
})

export const userRole = z.enum(['user', 'venue_staff', 'organizer', 'admin'])
export const user = z.object({
  id, displayName: text.optional(), email: z.email(), role: userRole,
  organizationIds: z.array(id), locale: z.literal('mn'), ...audit,
})

export const favorite = z.object({ id, userId: id, venueId: id, createdAt: timestamp })

export const review = z.object({
  id, userId: id, venueId: id, seatId: id.optional(), rating: z.int().min(1).max(5), body: longText,
  status: z.enum(['pending', 'published', 'rejected']), ...audit,
})

export const accessibility = z.object({
  id, venueId: id,
  feature: z.enum([
    'step_free_entrance', 'lift', 'accessible_toilet', 'wheelchair_seating', 'hearing_loop', 'accessible_parking',
  ]),
  available: z.boolean(), note: text.optional(), provenance,
})

export const dataSource = z.object({ id, name: text, url: httpsUrl, license: text })

export const verificationRecord = z.object({
  id, entityType: text, entityId: id, field: text, previousStatus: factStatus, newStatus: factStatus,
  evidenceUrl: httpsUrl.optional(), verifiedBy: id, verifiedAt: timestamp,
})

export const auditLog = z.object({
  id, actorId: id, action: text, entityType: text, entityId: id, before: z.unknown(), after: z.unknown(), at: timestamp,
})

/** Collection нэр → schema. */
export const collections = {
  venues: venue,
  venueModels: venueModel,
  venueLayouts: venueLayout,
  sections: section,
  seats: seat,
  seatViews: seatView,
  panoramas: panorama,
  events: event,
  eventSessions: eventSession,
  eventConfigurations: eventConfiguration,
  ticketProviders: ticketProvider,
  seatInventory,
  reservations: reservation,
  orders: order,
  organizations: organization,
  users: user,
  favorites: favorite,
  reviews: review,
  accessibility,
  dataSources: dataSource,
  verificationRecords: verificationRecord,
  auditLogs: auditLog,
}
