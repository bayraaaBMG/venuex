# VenueX: хөгжүүлэгч, AI агентад зориулсан заавар

React 19 + Vite + TypeScript SPA. Backend байхгүй (Phase 1). Хэрэглэгчид харагдах бүх текст монгол хэлээр.

## Команд

- `npm run dev`, `npm run build` (typecheck орсон), `npm run preview` (dist-ийг vercel.json-ий header-тэй үйлчилнэ)
- `npm run lint`, `npm test`, `npm run test:e2e` (3 хөтөч, 10 орчим минут)
- Нэг тест: `npx vitest run tests/unit/engine.test.ts`, `npx playwright test flows --project=desktop-chromium`
- `npm run data:build`: `data/curation.mjs` + `data/osm-snapshot.json` → `src/data/venues.json`
- `npm run data:import`: Overpass-аас дахин татна. Шаардлагагүй бол бүү ажиллуул (нийтийн сервер).

## Зөрчиж болохгүй дүрэм

1. **Мэдээлэл зохиож бүү бөглө.** Баримт бүр `source`, `status`, `checkedAt`-тай. Мэдэхгүй бол талбарыг орхино.
2. **3D загвар анхдагчаар DEMO.** APPROXIMATE, VERIFIED нь `evidence` шаардана; `validateLayout` болон Zod schema шалгана. Шалгалтыг сулруулж болохгүй.
3. **Хуурамч сул суудал, үнэ, хуваарь бүү харуул.** `LiveProvider`-ийг гэрээгүйгээр бүү хэрэгжүүл.
4. Төлбөртэй үйлчилгээ, Firebase Blaze, production deploy, secret commit: эзэмшигчийн зөвшөөрөлгүй хийхгүй.
5. Google Maps-аас өгөгдөл бүү хуул. OSM attribution-ийг бүү нуу.
6. `src/data/venues.json`-ийг гараар бүү зас. `data/curation.mjs`-ийг засаад `data:build` ажиллуул.
7. `data/curation.mjs` дэх `legacy` жагсаалтын **дарааллыг бүү өөрчил**: хэрэглэгчдийн хуучин дуртай газрын индекс.

## Бүтэц

- `src/engine/`: цэвэр TypeScript. React, Three.js импортлохгүй.
- `src/scene/`: Three.js зөвхөн энд. Lazy ачаална.
- `src/features/<нэр>/`: хуудас, түүний хэсгүүд.
- `src/integrations/tickets/`: тасалбарын adapter.
- `src/domain/schema.ts`: Zod. Хөтчийн bundle-д оруулж болохгүй.

## Анхаарах зүйл

- CSP `style-src 'self'`: JSX-ийн `style={{}}` CSSOM-оор тавигддаг тул ажиллана, харин `<style>` таг, HTML доторх `style=""` ажиллахгүй.
- Координат: метр; x баруун, y дээш, z тайзнаас үзэгч рүү. `yaw = 0` нь −z рүү харна; Three.js-д `rotation.y = -yaw`.
- URL-д хадгалах төлөвт `useSearchParams` биш `src/app/useUrlState.ts` ашигла: эхнийх нь дараалсан өөрчлөлтийг алдаж, хайлтын талбарын текстийг эвддэг.
- Browser тест OSM tile-ыг орлуулдаг тул газрын зургийн өөрчлөлтийг гараар мөн шалга.
- `SeatScene` хэрэгцээгээр зурна (тогтмол render loop байхгүй). Өөрчлөлт хийсний дараа render хүсэх ёстой.
- Хувилбарыг зориуд барьсан: react-router 7 (8 нь Node 22.22+), TypeScript 6 (typescript-eslint 7-г дэмжихгүй), jsdom 27. Учрыг docs/FEASIBILITY.md-ээс үз.
- 4173 порт завгүй бол Playwright эхлэхгүй: `npm run preview` ажиллаж байгаа эсэхийг шалга.

Гарсан өөрчлөлт бүрийн дараа CHANGELOG.md, шаардлагатай docs/ файлыг шинэчил. TEST_REPORT.md-д зөвхөн бодитоор ажиллуулсан тестийн үр дүн бич.
