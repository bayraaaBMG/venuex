# VenueX: хөгжүүлэгч, AI агентад зориулсан заавар

React 19 + Vite + TypeScript SPA. Backend байхгүй. Хэрэглэгчид харагдах бүх текст монгол хэлээр.

## Команд

- `npm run dev`, `npm run build` (typecheck орсон), `npm run preview` (dist-ийг vercel.json-ий header-тэй үйлчилнэ)
- `npm run lint`, `npm test`, `npm run test:e2e` (3 хөтөч, 20 орчим минут; 8 GB RAM-д `WORKERS=1`)
- Нэг тест: `npx vitest run tests/unit/engine.test.ts`, `npx playwright test flows --project=desktop-chromium`
- `npm run data:build`: `data/raw/` + `data/curation.mjs` + `data/review/decisions.json` → `src/data/*.json`, `docs/DATA_COVERAGE.md`. Бусад команд: docs/DATA_COLLECTION.md
- `npm run data -- collect`: OSM, Wikidata-аас дахин татна. Шаардлагагүй бол бүү ажиллуул (нийтийн сервер).
- `npm run benchmark`, `npm run test:lighthouse` (`RUNS`, `PAGES`, `PRESETS`), `npm run test:links`: компьютер сул үед.

## Зөрчиж болохгүй дүрэм

1. **Мэдээлэл зохиож бүү бөглө.** Баримт бүр `source`, `status`, `checkedAt`-тай. Мэдэхгүй бол талбарыг орхино.
2. **3D загвар анхдагчаар DEMO.** APPROXIMATE, VERIFIED нь `evidence` шаардана; `validateLayout` болон Zod schema шалгана. Шалгалтыг сулруулж болохгүй.
3. **Хуурамч сул суудал, үнэ, хуваарь бүү харуул.** `LiveProvider`-ийг гэрээгүйгээр бүү хэрэгжүүл.
4. Төлбөртэй үйлчилгээ, Firebase Blaze, production deploy, secret commit: эзэмшигчийн зөвшөөрөлгүй хийхгүй.
5. Google Maps-аас өгөгдөл бүү хуул. OSM attribution-ийг бүү нуу.
6. `src/data/*.json` (`media.json`-оос бусад), `data/ids.json`-ийг гараар бүү зас. `data/curation.mjs` эсвэл `data/review/decisions.json`-ийг засаад `data:build` ажиллуул.
7. `data/curation.mjs` дэх `legacy` жагсаалтын **дарааллыг бүү өөрчил**: хэрэглэгчдийн хуучин дуртай газрын индекс.

## Бүтэц

- `pipeline/`: өгөгдөл цуглуулах систем (Node, хөтчид орохгүй).
- `src/engine/`: цэвэр TypeScript. React, Three.js импортлохгүй. Загвар `templates/`, тоо `layouts.ts`, нэр `catalog.ts`.
- `src/scene/`: Three.js зөвхөн энд, Web Worker-т ажиллана. UI нь зөвхөн `host.ts`-ийн `startScene`-ийг дуудна.
- `src/features/<нэр>/`: хуудас, түүний хэсгүүд.
- `src/integrations/tickets/`: тасалбарын adapter.
- `src/domain/schema.ts`: Zod. Хөтчийн bundle-д оруулж болохгүй.

## Анхаарах зүйл

- CSP `style-src 'self'`: JSX-ийн `style={{}}` CSSOM-оор тавигддаг тул ажиллана, харин `<style>` таг, HTML доторх `style=""` ажиллахгүй.
- Координат: метр; x баруун, y дээш, z тайзнаас үзэгч рүү. `yaw = 0` нь −z рүү харна; Three.js-д `rotation.y = -yaw`.
- URL-д хадгалах төлөвт `useSearchParams` биш `src/app/useUrlState.ts` ашигла: эхнийх нь дараалсан өөрчлөлтийг алдаж, хайлтын талбарын текстийг эвддэг.
- Browser тест OSM tile-ыг орлуулдаг тул газрын зургийн өөрчлөлтийг гараар мөн шалга.
- `SeatScene`, `MediaScene` worker дотор ажиллана: `document`, `window` ашиглаж болохгүй. Хэрэгцээгээр зурна (тогтмол render loop байхгүй): өөрчлөлт хийсний дараа render хүсэх ёстой.
- Нийтэд бичих боломж (`/register` илгээх г.м.) нээхгүй: эхлээд эрхийн шалгалт, emulator тест.
- `public/media/` файл солиход нэрийн хувилбарыг (`-v2`) нэмж, `sha256`, `sizeBytes`-ийг шинэчил.
- Хувилбарыг зориуд барьсан: react-router 7 (8 нь Node 22.22+), TypeScript 6 (typescript-eslint 7-г дэмжихгүй), jsdom 27. Учрыг docs/FEASIBILITY.md-ээс үз.
- 4173 порт завгүй бол Playwright эхлэхгүй: `npm run preview` ажиллаж байгаа эсэхийг шалга.

Гарсан өөрчлөлт бүрийн дараа CHANGELOG.md, шаардлагатай docs/ файлыг шинэчил. TEST_REPORT.md-д зөвхөн бодитоор ажиллуулсан тестийн үр дүн бич.
