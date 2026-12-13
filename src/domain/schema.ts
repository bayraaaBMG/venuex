/**
 * Мэдээллийн сангийн entity-үүдийн Zod schema. Холбоос, эрхийн бүтэц: docs/DATABASE_SCHEMA.md
 *
 * Хөтчийн bundle-д ОРОХГҮЙ: pipeline/ нийтлэхийн өмнө, тест давхар шалгана.
 * Дараа нь серверийн validation, Firestore converter үүнд тулгуурлана.
 */
import { z } from 'zod'
import { venueTypeIds, venueTypes, type VenueCategory, type VenueType } from './taxonomy.ts'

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
export const layoutKind = z.enum(['stadium', 'arena', 'concert', 'theatre', 'cinema', 'exhibition', 'banquet', 'outdoor', 'circular', 'esports'])
export const venueType = z.enum(venueTypeIds as [VenueType, ...VenueType[]])
export const venueCategory = z.enum([...new Set(venueTypeIds.map((t) => venueTypes[t][3]))] as [VenueCategory, ...VenueCategory[]])
export const operationStatus = z.enum(['active', 'closed', 'temporarily-closed'])

export const provenance = z
  .object({ source: id, status: factStatus, checkedAt: date.nullable() })
  .refine((p) => p.status === 'UNVERIFIED' || p.checkedAt !== null, {
    message: 'Нягталсан төлөвт шалгасан огноо шаардлагатай',
  })
const fact = <T extends z.ZodType>(value: T) => z.intersection(z.object({ value, note: text.optional() }), provenance)

// Монгол Улсын хилийн хүрээ: өргөрөг, уртраг сольсон алдааг барина.
const coordinates = z.object({ lat: z.number().min(41.5).max(52.2), lng: z.number().min(87.7).max(120) })

const yesNo = z.enum(['yes', 'limited', 'no', 'designated'])
const provided = z.object({ available: z.boolean(), note: text.optional() })

/** Дутуу талбарыг орхино (= мэдэгдэхгүй). Салбар бүр тусдаа venue; барилга, танхим нь buildings, halls-д. */
export const venue = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    legacyId: z.int().nonnegative().optional(),
    organizationId: id.optional(),
    name: text,
    nameEn: text.optional(),
    aliases: z.array(text).max(20).optional(),
    osmName: text.optional(),
    osmRef: z.string().regex(/^(node|way|relation)\/\d+$/).optional(),
    wikidata: z.string().regex(/^Q\d+$/).optional(),
    category: venueCategory,
    types: z.array(venueType).min(1),
    autoClassified: z.literal(true).optional(),
    region: text,
    soum: text.optional(),
    district: text.optional(),
    khoroo: z.int().min(1).max(50).optional(),
    listing: provenance,
    hintSource: id.optional(),
    operation: fact(operationStatus).optional(),
    location: fact(coordinates).optional(),
    address: fact(text).optional(),
    capacity: fact(z.int().positive().max(200_000)).optional(),
    seatCount: fact(z.int().positive().max(200_000)).optional(),
    website: fact(httpsUrl).optional(),
    facebook: fact(httpsUrl).optional(),
    phone: fact(z.string().regex(/^\+?[\d\s-]{6,20}$/)).optional(),
    email: fact(z.email()).optional(),
    openingHours: fact(text).optional(),
    priceRange: fact(z.object({ min: mnt, max: mnt })).optional(),
    wheelchair: fact(yesNo).optional(),
    accessibleToilet: fact(yesNo).optional(),
    services: fact(z.array(text).min(1).max(50)).optional(),
    parking: fact(z.object({ available: z.boolean(), spaces: z.int().positive().optional() })).optional(),
    publicTransport: fact(text).optional(),
    childFriendly: fact(provided).optional(),
    toilets: fact(provided).optional(),
    food: fact(provided).optional(),
    ticketProviderIds: z.array(id).max(20).optional(),
    modelId: id.optional(),
    panoramaId: id.optional(),
    layoutId: id.nullable(),
  })
  .strict()
  .refine((v) => v.category === venueTypes[v.types[0]][3], { message: 'category нь types[0]-тэй таарахгүй байна' })
  .refine((v) => !(v.soum && v.district), { message: 'Сум, дүүрэг зэрэг байж болохгүй' })

/** Нэг салбарын нэг барилга. */
export const building = z.object({ id, venueId: id, name: text, floors: z.int().positive().max(100).optional(), location: fact(coordinates).optional(), ...audit })
/** Барилга доторх танхим: багтаамж, суудлын зураглал танхим тус бүрд өөр. */
export const hall = z.object({
  id, venueId: id, buildingId: id.optional(), name: text, types: z.array(venueType).min(1),
  capacity: fact(z.int().positive().max(200_000)).optional(), layoutId: id.optional(), modelId: id.optional(), panoramaId: id.optional(), ...audit,
})
/** Зураг бүрд эрхийн нотолгоо заавал. */
export const venueImage = z.object({
  id, venueId: id, hallId: id.optional(), url: httpsUrl, alt: text, author: text, license: text,
  consentRef: id.optional(), status: z.enum(['pending', 'approved', 'rejected']), ...audit,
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

export const section = z.object({ id, layoutId: id, tier: z.enum(['floor', 'lower', 'upper', 'balcony', 'box']), sector: text, name: text, category: seatCategory, sortOrder: z.int() })

export const seat = z.object({
  id: z.string().regex(/^[^/]+\/[^/]+-\d+-\d+$/),
  code: text,
  sector: text,
  section: id,
  row: z.int().positive(),
  number: z.int().positive(),
  category: seatCategory,
  accessible: z.boolean(),
  companion: z.boolean(),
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
  hotspots: z.array(z.object({ yaw: z.number(), pitch: z.number().min(-90).max(90), label: text, targetId: id.optional() })).max(50).optional(),
  version: z.int().positive().optional(),
  /** Байгууллагын зураг авах, нийтлэх зөвшөөрлийн лавлагаа. */
  consentRef: id,
})

const mediaBase = {
  id, title: text, version: z.int().positive(),
  /** Нэрэнд хувилбар орсон тул файлыг хөтөч удаан хадгалж болно. */
  file: z.string().regex(/^\/media\/[a-z0-9-]+-v\d+\.(webp|glb)$/),
  sizeBytes: z.int().positive().max(25_000_000), sha256: z.string().regex(/^[0-9a-f]{64}$/),
  author: text, license: text, createdAt: date, venueId: id.optional(), layoutId: id,
  /** Байгууллагын нийтлэх зөвшөөрөл. DEMO биш бүх файлд заавал. */
  consentRef: id.optional(), ...modelTrust,
}
/** Статик 3D загвар, 360 зургийн бүртгэл: src/data/media.json. */
export const mediaManifest = z.object({
  /** Engine-тэй ижил: метр, y дээш, баруун гарын дүрэм, yaw 0 нь −z (тайз) рүү. */
  coordinateSystem: z.object({ unit: z.literal('metre'), up: z.literal('y'), handedness: z.literal('right'), forward: z.literal('-z') }).strict(),
  panoramas: z.array(z.object({
    ...mediaBase, projection: z.literal('equirectangular'), width: z.int().max(8192), height: z.int().max(4096), eye: vec3,
    /** Эхний харц, радиан. */
    look: z.object({ yaw: z.number(), pitch: z.number() }),
    hotspots: z.array(z.object({ yaw: z.number(), pitch: z.number(), label: text, targetId: id.optional() }).strict()).max(50),
  }).strict().refine((p) => p.width === p.height * 2, { message: '360 зураг 2:1 харьцаатай байна' })
    .refine(isHonest, honest).refine((p) => p.status === 'DEMO' || !!p.consentRef, { message: 'Нийтлэх зөвшөөрөл шаардлагатай' })),
  models: z.array(z.object({
    ...mediaBase, format: z.literal('glb'), scale: z.number().positive(),
    /** Суудлын камерын цэгүүд. */
    anchors: z.array(z.object({ id, label: text, seatCode: text, position: vec3, yaw: z.number(), pitch: z.number() }).strict()).min(1),
  }).strict().refine(isHonest, honest).refine((p) => p.status === 'DEMO' || !!p.consentRef, { message: 'Нийтлэх зөвшөөрөл шаардлагатай' })),
}).strict()

export const event = z.object({
  id, organizationId: id.optional(), title: text, description: longText, category: venueCategory,
  /** demo: интерфэйсийн жишээ. Бодит арга хэмжээтэй нэг жагсаалтад холихгүй. */
  kind: z.enum(['real', 'demo']),
  ageLimit: z.int().min(0).max(21).optional(), posterUrl: httpsUrl.optional(),
  status: z.enum(['draft', 'published', 'cancelled']), source: provenance, ...audit,
})

export const eventSession = z
  .object({
    id, eventId: id,
    /** Бодит газар эсвэл DEMO танхим. Улс даяарх арга хэмжээнд аль нь ч байхгүй. */
    venueId: id.optional(), layoutId: id.optional(), configurationId: id.optional(), region: text.optional(),
    startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }), allDay: z.boolean(),
    timeZone: z.enum(['Asia/Ulaanbaatar', 'Asia/Hovd']),
    providerId: id.optional(), bookingUrl: httpsUrl.optional(), priceFrom: fact(mnt).optional(),
    status: z.enum(['scheduled', 'postponed', 'cancelled', 'completed']),
  })
  .refine((s) => Date.parse(s.startsAt) < Date.parse(s.endsAt), { message: 'Дуусах цаг эхлэхээс хойш байх ёстой' })

export const eventConfiguration = z.object({
  id, layoutId: id, name: text, focusLabel: text,
  focus: z.object({
    type: z.enum(['plane', 'field']), center: vec3,
    width: z.number().positive(), height: z.number().nonnegative(), depth: z.number().positive(), yaw: z.number().optional(),
    look: z.enum(['stage', 'screen', 'basketball', 'ice', 'football', 'boxing', 'ring', 'mat']),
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
  id, name: text, website: fact(httpsUrl).optional(), registrationNumber: z.string().regex(/^\d{7}$/).optional(),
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

export const dataSource = z.object({ id, name: text, url: httpsUrl.optional(), license: text })

export const verificationRecord = z.object({
  id, entityType: text, entityId: id, field: text, previousStatus: factStatus, newStatus: factStatus,
  evidenceUrl: httpsUrl.optional(), verifiedBy: id, verifiedAt: timestamp,
})

export const auditLog = z.object({
  id, actorId: id, action: text, entityType: text, entityId: id, before: z.unknown(), after: z.unknown(), at: timestamp,
})

export const changeRequestKind = z.enum([
  'create-organization', 'claim-venue', 'edit-venue', 'add-branch', 'add-hall', 'add-event', 'import-seat-plan', 'upload-image', 'upload-model', 'verify',
])
/** Байгууллагын бүх хүсэлт: src/domain/moderation.ts-ийн төлөвийн машинаар л шилжинэ. */
export const changeRequest = z.object({
  id, kind: changeRequestKind, organizationId: id.optional(), venueId: id.optional(), requestedBy: id,
  payload: z.record(z.string(), z.unknown()), evidence: z.array(httpsUrl).max(20),
  status: z.enum(['draft', 'submitted', 'in-review', 'needs-info', 'approved', 'rejected', 'withdrawn']),
  reviewedBy: id.optional(), reviewNote: longText.optional(), ...audit,
})
export const organizationClaim = z.object({
  id, organizationId: id, venueId: id, userId: id, proof: z.enum(['official-email', 'official-document', 'phone-callback']),
  status: z.enum(['pending', 'approved', 'rejected']), decidedBy: id.optional(), ...audit,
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
  buildings: building,
  halls: hall,
  venueImages: venueImage,
  changeRequests: changeRequest,
  organizationClaims: organizationClaim,
}
