# Байршуулалт

**Production-д байршуулаагүй, remote repository руу push хийгээгүй.** Хоёулаа эзэмшигчийн зөвшөөрөл шаардана.

## Локал

```bash
npm install
npm run build      # dist/
npm run preview    # vercel.json-ий header, rewrite-тай ижил: http://localhost:4173
```

## Байршуулахаас өмнө

- [ ] Host сонгох. Төсөл арилжааны болох тул **Vercel Hobby тохирохгүй**. Санал: [HOSTING_COMPARISON.md](HOSTING_COMPARISON.md).
- [ ] Домэйн. Дараа нь `sitemap.xml`, canonical URL нэмнэ.
- [ ] Холбоо барих имэйл: мэдээлэл засуулах хүсэлт, OSM tile бодлогын зөвлөмж.
- [ ] Нууцлалын бодлого, үйлчилгээний нөхцөлийг хуульчаар хянуулах (одоо ноорог).
- [ ] `npm run check`, `npm run test:links`, `npm audit` цэвэр.

## Vercel (зөвхөн Pro эсвэл арилжааны бус туршилт)

`vercel.json` бэлэн: Vite, SPA rewrite, CSP болон бусад header, hash-тай файлын урт cache. Repository-г холбоод өөр тохиргоо хэрэггүй. Environment variable байхгүй.

Байршуулсны дараа: `/venues/aic-steppe-arena/seats`-ийг шууд нээж үзэх (rewrite), console-д CSP алдаагүйг, газрын зураг харагдаж байгааг шалгах.

## Өөр статик host

Гурван зүйл шаардлагатай: `dist/`-ийг үйлчлэх; `/assets/`, `/media/`-ээс бусад замыг `index.html` руу чиглүүлэх; `vercel.json`-ий header-уудыг тавих.

## Буцаах

Vercel дээр өмнөх deployment-ийг promote хийнэ. Өгөгдлийн сан байхгүй тул migration буцаах шаардлагагүй.
