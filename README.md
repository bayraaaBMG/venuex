# VenueX

**Суудлаа мэдэрч сонго.** Монголын үзвэр, үйлчилгээний газрын лавлах. Тасалбар авахаасаа өмнө суудлаасаа тайз хэрхэн харагдахыг 3D-ээр үзнэ.

Төлөв: **0.2.0, Phase 1**. Production-д байршуулаагүй.

## Ажиллуулах

Node.js 22.12 ба түүнээс дээш хувилбар шаардлагатай.

```bash
npm install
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
| Лавлах | `/venues` | 156 газар; хайлт, ангилал, аймаг, дүүргээр шүүх. Шүүлтүүр URL-д хадгалагдана |
| Дэлгэрэнгүй | `/venues/:id` | Баримт бүрийн эх сурвалж, шалгасан огноо, төлөв; албан ёсны захиалгын холбоос |
| Газрын зураг | `/map` | Координаттай 143 газар |
| Суудлын харагдац | `/venues/:id/seats`, `/halls/:layout` | 2D/3D, суудлаас харах, зай, өнцөг, халхлалт, харьцуулалт, fullscreen |
| Арга хэмжээ | `/events` | Тасалбарын платформын холбоос. Хуваарийг хараахан харуулахгүй |
| Дуртай газар | `/favorites` | Зөвхөн энэ хөтчид хадгална |

## Мэдэж байх ёстой хязгаар

- **Бүх 3D загвар DEMO.** Тухайн барилгын бодит хэмжилтээр хийгээгүй, танхимын төрлийн жишээ загвар.
- Сул суудал, үнэ, хуваарь харуулахгүй. Үүнд тасалбарын системтэй хийсэн гэрээ, албан ёсны API хэрэгтэй.
- Лавлах бүрэн биш. Дутууг [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md)-д жагсаав.

## Тест

```bash
npm run typecheck
npm run lint
npm test                            # unit + integration
npx playwright install              # анх удаа: хөтчүүдийг татна
npm run test:e2e                    # desktop Chromium, Android, iPhone (WebKit)
npm run build && npm run test:links
npm run build && npm run test:lighthouse
```

Хамгийн сүүлийн бодит үр дүн: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Баримт

[Боломжийн судалгаа](docs/FEASIBILITY.md) · [Бүтээгдэхүүний шаардлага](docs/PRODUCT_REQUIREMENTS.md) · [Архитектур](docs/ARCHITECTURE.md) · [Өгөгдлийн сан](docs/DATABASE_SCHEMA.md) · [3D engine](docs/3D_ENGINE.md) · [Эх сурвалж](docs/DATA_SOURCES.md) · [Аюулгүй байдал](docs/SECURITY.md) · [Байршуулалт](docs/DEPLOYMENT.md) · [Замын зураг](docs/ROADMAP.md) · [Өөрчлөлтүүд](CHANGELOG.md)

Анхны нэг файлтай MVP: `git show baseline-mvp-0.1:index.html`
