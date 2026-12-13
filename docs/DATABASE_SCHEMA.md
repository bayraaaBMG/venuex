# Өгөгдлийн сангийн загвар

**Төлөв: загвар, validation бэлэн. Өгөгдлийн сан хараахан үүсгээгүй.** Апп статик JSON ашиглана.

Талбар бүрийн нарийн тодорхойлолт, шалгалт: [`src/domain/schema.ts`](../src/domain/schema.ts) (Zod). Доорх нь холбоос, эрх, зохион байгуулалт.

## Entity ба холбоос

| Collection | Гол холбоос | Тайлбар |
|---|---|---|
| `venues` | → organizations | Баримт бүр `{value, source, status, checkedAt}` |
| `buildings` | → venues, organizations | Нэг газрын барилга |
| `halls` | → buildings, venueLayouts | Танхим, багтаамж |
| `venueImages` | → venues | Зөвшөөрлийн лавлагаа заавал |
| `venueModels` | → venues | 3D файл (procedural, GLB), лиценз, төлөв |
| `venueLayouts` | → venues | Суудлын схемийн хувилбар |
| `sections` | → venueLayouts | Сектор |
| `seats` | → sections | Координат, нүдний цэг |
| `seatViews` | → seats, eventConfigurations | Урьдчилан тооцсон харагдац |
| `panoramas` | → venues, seats? | Зөвшөөрлийн лавлагаа заавал |
| `events` | → organizations | Арга хэмжээ |
| `eventSessions` | → events, venues, eventConfigurations, ticketProviders? | Тодорхой өдөр, цаг |
| `eventConfigurations` | → venueLayouts | Тайзны байрлал, хаалттай сектор |
| `ticketProviders` | | `live` горимд гэрээ заавал |
| `seatInventory` | → eventSessions, seats, ticketProviders | Сул суудал, үнэ, `asOf`, `version` |
| `reservations` | → eventSessions, users, seats[] | Түр түгжээ, дуусах хугацаа |
| `orders` | → reservations, users, ticketProviders | Захиалга, буцаалт |
| `organizations` | → users[] | Танхим, зохион байгуулагч |
| `users` | → organizations[] | Эрх: user, venue_staff, organizer, admin |
| `favorites` | → users, venues | |
| `reviews` | → users, venues, seats? | Нийтлэхийн өмнө хянана |
| `accessibility` | → venues | Хүртээмж, эх сурвалжтай |
| `dataSources` | | Нэр, URL, лиценз |
| `changeRequests` | → organizations, venues, users | Байгууллагын хүсэлт: ноорог → илгээсэн → хянаж буй → зөвшөөрсөн, татгалзсан |
| `organizationClaims` | → organizations, venues | Газраа өмчлөх хүсэлт |
| `verificationRecords` | → дурын entity | Төлөв өөрчилсөн түүх |
| `auditLogs` | → users | Зөвхөн нэмнэ, засахгүй |

## Schema-д шалгадаг гол дүрэм

- Нягтласан төлөвт шалгасан огноо заавал.
- Координат Монгол Улсын хүрээнд (өргөрөг, уртраг сольсныг барина).
- APPROXIMATE, VERIFIED загварт нотолгоо; VERIFIED-д баталсан этгээд.
- `live` провайдерт гэрээ; панорамад зөвшөөрөл.
- Дуусах цаг эхлэхээс хойш. Үнэ бүхэл төгрөг. Нэг түгжээнд 1–10 суудал.

501 газрыг энэ schema-аар тестээр шалгадаг. Мэдэхгүй талбарыг хоосон орхино, таамаглаж бөглөхгүй.

## Эрхийн бүтэц

У: унших, Б: бичих, Ө: зөвхөн өөрийн, Г: зөвхөн өөрийн байгууллагын, —: хориотой.

| Collection | Зочин | Хэрэглэгч | Танхимын ажилтан | Зохион байгуулагч | Админ |
|---|---|---|---|---|---|
| venues, venueModels, venueLayouts, sections, seats, seatViews, panoramas, accessibility | У | У | У, Б (Г)¹ | У | У, Б |
| events, eventSessions, eventConfigurations | У нийтэлсэн | У нийтэлсэн | У; Б (Г) | У; Б (Г) | У, Б |
| ticketProviders, dataSources | У | У | У | У | У, Б |
| seatInventory | У | У | У | У | У² |
| reservations, orders | — | У (Ө)² | — | У нэгтгэл (Г) | У |
| favorites | — | У, Б (Ө) | У, Б (Ө) | У, Б (Ө) | — |
| reviews | У нийтэлсэн | Б (Ө) | У | У | У, Б |
| users | — | У, Б (Ө)³ | Ө | Ө | У, Б |
| organizations | У нэр, төлөв | У нэр, төлөв | Б (Г)³ | Б (Г)³ | У, Б |
| changeRequests, organizationClaims | — | Ө: үүсгэх, татах | Ө, Г | Ө, Г | У, шийдэх⁴ |
| verificationRecords | У | У | У | У | У, нэмэх |
| auditLogs | — | — | — | — | У² |

¹ Засвар нь шууд OFFICIAL, VERIFIED болохгүй; админ баталгаажуулна.
² Зөвхөн сервер бичнэ. Хөтчөөс хэн ч, админ ч шууд бичихгүй.
³ `role`, `organizationIds`, `verified` талбарыг өөрөө өөрчилж чадахгүй.
⁴ Өөрийн илгээсэн хүсэлтийг админ ч өөрөө шийдэхгүй. Дүрэм: `src/domain/moderation.ts`.

## Давхар борлуулалтаас хамгаалах

Суудал түгжих нь нэг transaction: бүх суудал `available` эсэхийг шалгаж, `held` болгож, `version` нэмж, `reservation` үүсгэнэ. `idempotencyKey` нь давтсан хүсэлтийг барина. **Эцсийн үнэн нь тасалбарын платформын систем**; VenueX өөрөө суудал зарсан гэж хэзээ ч шийдэхгүй.

Энэ логик итгэмжлэгдсэн сервер шаардана. Firebase Spark дээр Cloud Functions байхгүй тул Phase 3-ын өмнө серверийн сонголтыг эзэмшигч шийднэ.

## Firestore дээрх зохион байгуулалт

Дээрх бол логик загвар. `seats`, `seatInventory`-г суудал бүрээр document болговол үнэгүй хязгаар өдөртөө дуусна ([тооцоо](FEASIBILITY.md#firebase-spark)). Иймд:

- `seats`, `sections`, `venueLayouts`: хувилбартай статик JSON, CDN-ээс.
- `seatInventory`: `eventSessions/{id}/inventory/{sectionId}`, нэг document-д нэг сектор.
- `venues`: статик файл хэвээр, байгууллагын засвар батлагдсаны дараа дахин build.
