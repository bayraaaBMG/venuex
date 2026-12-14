# VenueX

**Суудлаа мэдэрч сонго.** Монголын үзвэр, үйлчилгээний газрын лавлах. Тасалбар авахаасаа өмнө суудлаасаа тайз хэрхэн харагдахыг 3D-ээр үзнэ.

Төлөв: **v0.3.0 · Phase 2** (`main` branch). Production-д байршуулаагүй.

[Өөрчлөлтийн түүх](CHANGELOG.md) · [Хөгжүүлэлтийн замын зураг](docs/ROADMAP.md) · [Хөгжүүлэгчийн заавар](CONTRIBUTING.md) · [Төслийн баримтын индекс](docs/INDEX.md)

> **Анхаар:** 3D загварууд нь DEMO; бодит танхимын баталгаажсан хэмжилт, бодит тасалбарын үлдэгдэл, төлбөрийн холболт хараахан байхгүй.

## Ажиллуулах

Node.js 22.12 ба түүнээс дээш хувилбар шаардлагатай.

```bash
npm ci
npm run dev        # http://localhost:5173
```

Production build-ийг аюулгүй байдлын header-тэй нь локал дээр үзэх:

```bash
npm run build
npm run preview    # http://localhost:4173
```

API key, `.env` файл, бүртгэл шаардахгүй. Газрын зургийн дэвсгэр (OpenStreetMap) л интернэт ашиглана.

## Юу ажилладаг вэ

| Хуудас | Зам | Боломж |
|---|---|---|
| Нүүр | `/` | Хайлт, суудал сонгож үзэх жишээ, ангилал |
| Лавлах | `/venues` | 501 газар; хайлт, төрөл, аймаг, сум, дүүргээр шүүх. Шүүлтүүр URL-д хадгалагдана |
| Дэлгэрэнгүй | `/venues/:id` | Баримт бүрийн эх сурвалж, шалгасан огноо, төлөв; албан ёсны захиалгын холбоос |
| Газрын зураг | `/map` | Координаттай 497 газар, бүлэглэлтэй |
| Суудлын харагдац | `/venues/:id/seats`, `/halls/:layout` | 2D/3D, суудлаас харах, зай, өнцөг, халхлалт, харьцуулалт, fullscreen, суудлын зөвлөмж |
| 360 ба 3D файл | `/panorama` | 360 зураг, GLB загвар үзүүлэгч (DEMO агуулга) |
| Байгууллага | `/register` | Хүсэлтийн файл бэлдэнэ. Хаашаа ч илгээхгүй |
| Арга хэмжээ | `/events` | Календарь, шүүлт. Бодит нь одоогоор Наадам; бусад нь DEMO тэмдэгтэй жишээ |
| Дуртай газар | `/favorites` | Зөвхөн энэ хөтчид хадгална |

## Мэдэж байх ёстой хязгаар

- **Бүх 3D загвар DEMO.** Тухайн барилгын бодит хэмжилтээр хийгээгүй, танхимын төрлийн жишээ загвар.
- Сул суудал, үнэ, хуваарь харуулахгүй. Үүнд тасалбарын системтэй хийсэн гэрээ, албан ёсны API хэрэгтэй.
- Лавлах бүрэн биш: сумдын гуравны нэгд л газар бий. [Хамрах хүрээ](docs/DATA_COVERAGE.md).
- Албан ёсоор баталгаажсан (VERIFIED) газар хараахан байхгүй.

## Тест

```bash
npm run typecheck
npm run lint
npm test                            # unit + integration
npx playwright install              # анх удаа: хөтчүүдийг татна
npm run test:e2e                    # desktop Chromium, Android, iPhone. 8 GB RAM бол WORKERS=1
npm run build && npm run test:links
npm run build && npm run test:lighthouse
npm run benchmark                   # 3D: 100–20 000 суудал
```

Хамгийн сүүлийн бодит үр дүн: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Баримт

**Phase 2:** [Тайлан](docs/PHASE_2_REPORT.md) · [Хурд](docs/PERFORMANCE_REPORT.md) · [3D benchmark](docs/3D_BENCHMARK.md) · [Өгөгдөл цуглуулах](docs/DATA_COLLECTION.md) · [Хамрах хүрээ](docs/DATA_COVERAGE.md) · [Лиценз](docs/DATA_LICENSES.md) · [Баталгаажуулалт](docs/VENUE_VERIFICATION.md) · [Нарийвчлал](docs/SEATVIEW_ACCURACY.md) · [Танхимтай хамтрах](docs/VENUE_PARTNERSHIP.md) · [360 заавар](docs/PANORAMA_GUIDE.md) · [Host](docs/HOSTING_COMPARISON.md) · [Холбоос](docs/LINK_AUDIT.md)

**Суурь:** [Боломжийн судалгаа](docs/FEASIBILITY.md) · [Бүтээгдэхүүний шаардлага](docs/PRODUCT_REQUIREMENTS.md) · [Архитектур](docs/ARCHITECTURE.md) · [Өгөгдлийн сан](docs/DATABASE_SCHEMA.md) · [3D engine](docs/3D_ENGINE.md) · [Эх сурвалж](docs/DATA_SOURCES.md) · [Аюулгүй байдал](docs/SECURITY.md) · [Байршуулалт](docs/DEPLOYMENT.md) · [Замын зураг](docs/ROADMAP.md) · [Өөрчлөлтүүд](CHANGELOG.md)

Анхны нэг файлтай MVP: `git show baseline-mvp-0.1:index.html`
