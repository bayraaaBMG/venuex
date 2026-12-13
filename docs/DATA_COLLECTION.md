# Өгөгдөл цуглуулах систем

Код: `pipeline/`. Ажиллуулах: `npm run data -- <команд>`.

## Урсгал

| Шат | Юу хийдэг вэ | Код, файл |
|---|---|---|
| 1. Collect | OSM (Overpass), Wikidata-аас татна | `collect.ts` → `data/raw/` |
| 2. Normalize | Нэр, утас, хаяг, аймаг, сум, ангиллыг нэг хэлбэрт оруулна | `normalize.ts` |
| 3. Validate | Zod schema, Монгол Улсын хүрээ, эх сурвалж, огноо | `publish.ts` |
| 4. Deduplicate | Ижил нэр, ижил төрөл, 250 м дотор бол нэгтгэнэ. Эргэлзээтэйг хүнд үлдээнэ | `dedupe.ts` |
| 5. Review | Хүний шийдвэр | `data/review/decisions.json` |
| 6. Publish | Тогтвортой ID-тайгаар нийтэлж, өөрчлөлтийг түүхэнд бичнэ | `src/data/`, `data/history.jsonl` |
| 7. Update | Хуучирсан баримтыг жагсаана | `npm run data -- stale 180` |

## Команд

```bash
npm run data -- check              # нийтлэхгүй, зөвхөн шалгана
npm run data:build                 # шалгаад нийтэлнэ, DATA_COVERAGE.md шинэчилнэ
npm run data -- import жагсаалт.csv # саналыг data/submissions/ руу
npm run data -- export venues.csv  # эсвэл .json
npm run data -- stale 180          # 180 хоногоос хуучин баримт
npm run data -- collect            # дахин татах. Нийтийн сервер тул хэрэгтэй үед л
```

## Байгууллагаас ирсэн жагсаалт оруулах

1. [templates/venues.csv](templates/venues.csv)-г бөглүүлнэ. `types` баганад [taxonomy.ts](../src/domain/taxonomy.ts)-ийн нэрийг `;`-ээр тусгаарлана.
2. `npm run data -- import файл.csv`. Бүх утга **UNVERIFIED** болно; файл дотор төлөв зааж болохгүй.
3. Эх сурвалжтай нь тулгаж, `data/review/decisions.json`-д бичнэ:

```json
{ "submission/<key>": { "action": "approve", "reason": "Албан бичгээр ирсэн, 2026-12-20" } }
```

4. `npm run data:build`, дараа нь `npm test`.

## Шийдвэрийн төрөл

| `action` | Хэзээ |
|---|---|
| `approve` | Саналыг нийтлэх |
| `reject` | Нийтлэхгүй. `reason` бичнэ |
| `edit` | Нэр, төрлийг засах |
| `merge` | `with`-д заасан бичлэгтэй нэгтгэх. Хуучин хаяг шинэ рүү шилжинэ |
| `distinct` | Төстэй боловч өөр газар |

## Засаж болохгүй файл

`src/data/*.json`, `data/ids.json`, `data/history.jsonl`, `docs/DATA_COVERAGE.md`-г скрипт үүсгэнэ. Гараар засах зүйл: `data/curation.mjs`, `data/review/decisions.json`.

## Одоогийн үр дүн

501 газар. 27 давхардлыг нэгтгэж, 981 объектыг ангилал тодорхойгүй, нэргүй, үйлчилгээний газар биш зэрэг шалтгаанаар хассан. Дэлгэрэнгүй: [DATA_COVERAGE.md](DATA_COVERAGE.md).

Хүн шийдэх ёстой:

- **8 давхардаж болзошгүй хос**, **46 тааруулаагүй Wikidata бичлэг**: `data/review/queue.json`.
- **291 газрын ангиллыг дүрмээр** тогтоосон, нэг бүрчлэн нягтлаагүй.
- **3 зөрчил:**

| Газар | Талбар | Нийтэлсэн | Нөгөө эх сурвалж |
|---|---|---|---|
| Төв цэнгэлдэх | Багтаамж | 12 500 (Wikipedia) | 20 000 (Wikidata) |
| AIC Steppe Arena | Багтаамж | 2 600 (албан сайт) | 3 600 (Wikidata) |
| OSM `way/669481264` | Байршил | OSM | Wikidata, 2.7 км зөрүүтэй |
