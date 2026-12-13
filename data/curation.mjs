/**
 * Гараар бэлтгэсэн лавлахын жагсаалт. OSM-ийн түүхий өгөгдлөөс аль объектыг,
 * ямар ангиллаар авахыг энд заана. Координат энд бичихгүй (OSM-ээс импортолно).
 *
 * legacy: MVP 0.1-ийн дараалал = хуучин ID (localStorage дахь дуртай газрыг шилжүүлэхэд хэрэгтэй).
 *         Дарааллыг ӨӨРЧИЛЖ БОЛОХГҮЙ.
 */
export const CHECKED_AT = '2026-12-13'

// [slug, нэр, ангилал, бүс, эх сурвалж (MVP-ийнх), osm | null]
export const legacy = [
  ['tuv-tsengeldekh', 'Төв цэнгэлдэх хүрээлэн', 'sport', 'Улаанбаатар', 'stadium', 'way/108195289'],
  ['aic-steppe-arena', 'AIC Steppe Arena', 'sport', 'Улаанбаатар', 'steppe', 'way/904727718'],
  ['ug-arena', 'UG Arena', 'sport', 'Улаанбаатар', 'ticket', null],
  ['asa-arena', 'ASA Arena', 'concert', 'Улаанбаатар', 'ticket', 'way/344181085'],
  ['buyant-ukhaa', 'Буянт-Ухаа спортын ордон', 'sport', 'Улаанбаатар', 'culture', 'node/2268098595'],
  ['sportiin-tuv-ordon', 'Спортын төв ордон', 'sport', 'Улаанбаатар', 'ub', 'relation/2126611'],
  ['bukhiin-urguu', 'Монгол бөхийн өргөө', 'sport', 'Улаанбаатар', 'ub', 'way/134370652'],
  ['ulaanbaatar-teatr', 'Улаанбаатар театр', 'theatre', 'Улаанбаатар', 'ticket', null],
  ['duuri-bujgiin-teatr', 'Улсын дуурь бүжгийн эрдмийн театр', 'theatre', 'Улаанбаатар', 'ministry', 'way/220892826'],
  ['dramiin-teatr', 'Улсын драмын эрдмийн театр', 'theatre', 'Улаанбаатар', 'ministry', 'way/388105059'],
  ['khuukheldein-teatr', 'Улсын хүүхэлдэйн театр', 'theatre', 'Улаанбаатар', 'ministry', 'node/5881518694'],
  ['undesnii-urlagiin-ikh-teatr', 'Үндэсний урлагийн их театр', 'theatre', 'Улаанбаатар', 'ministry', null],
  ['soyoliin-tuv-urguu', 'Соёлын төв өргөө', 'concert', 'Улаанбаатар', 'ticket', null],
  ['ulaanbaatar-palas', 'Улаанбаатар Палас', 'concert', 'Улаанбаатар', 'loca', null],
  ['khuukhdiin-ordon', 'Монголын хүүхдийн ордон', 'culture', 'Улаанбаатар', 'ub', null],
  ['rtsnk', 'Оросын шинжлэх ухаан, соёлын төв (РЦНК)', 'theatre', 'Улаанбаатар', 'ub', null],
  ['urguu-kino', 'Өргөө кинотеатр', 'cinema', 'Улаанбаатар', 'ub', 'way/155447732'],
  ['tengis-kino', 'Тэнгис кинотеатр', 'cinema', 'Улаанбаатар', 'ub', 'way/129230047'],
  ['chinggis-khaan-muzei', 'Чингис хаан үндэсний музей', 'museum', 'Улаанбаатар', 'ministry', 'way/906834907'],
  ['undesnii-muzei', 'Монголын үндэсний музей', 'museum', 'Улаанбаатар', 'ministry', 'way/155433850'],
  ['bogd-khaanii-ordon', 'Богд хааны ордон музей', 'museum', 'Улаанбаатар', 'ministry', 'way/394198638'],
  ['choijin-lam', 'Чойжин ламын сүм музей', 'museum', 'Улаанбаатар', 'ministry', 'way/443874629'],
  ['baigaliin-tuukhiin-muzei', 'Байгалийн түүхийн музей', 'museum', 'Улаанбаатар', 'ministry', 'way/129230039'],
  ['teatriin-muzei', 'Монголын театрын музей', 'museum', 'Улаанбаатар', 'ministry', 'node/2531717704'],
  ['uran-zurgiin-galerei', 'Монголын уран зургийн галерей', 'museum', 'Улаанбаатар', 'ministry', 'node/2317211950'],
  ['naash-ir', 'НААШ ИР тоглоомын төв', 'entertainment', 'Улаанбаатар', 'ticket', null],
  ['arkhangai-muzei', 'Архангай аймгийн музей', 'museum', 'Архангай', 'museum', 'node/884302796'],
  ['bayankhongor-muzei', 'Баянхонгор аймгийн музей', 'museum', 'Баянхонгор', 'museum', null],
  ['danzanravjaa-muzei', 'Данзанравжаагийн музей', 'museum', 'Дорноговь', 'museum', null],
  ['dornod-muzei', 'Дорнод аймгийн музей', 'museum', 'Дорнод', 'museum', 'way/437579472'],
  ['dundgovi-muzei', 'Дундговь аймгийн музей', 'museum', 'Дундговь', 'museum', 'way/200073344'],
  ['tuv-aimgiin-muzei', 'Төв аймгийн музей', 'museum', 'Төв', 'tuv', null],
  ['mongol-tuurgatan', 'Монгол туургатан театр', 'theatre', 'Төв', 'tuv', null],
  ['kharkhorum-muzei', 'Хархорум музей', 'museum', 'Өвөрхангай', 'ministry', 'way/194109784'],
  ['khushuu-tsaidam', 'Хөшөө Цайдам музей', 'museum', 'Архангай', 'ministry', 'node/6580819186'],
  ['khentii-muzei', 'Хэнтий аймгийн музей', 'museum', 'Хэнтий', 'museum', null],
]

// OSM-ээс нэмсэн газрууд. [osm, ангилал, нэрийн засвар?]
// Нэрийн засвар нь зөвхөн галиг/орчуулга/бичилт жигдлэх зорилготой; анхны нэр osmName талбарт хадгалагдана.
export const fromOsm = [
  ['node/478559821', 'museum'],
  ['way/225053495', 'theatre'],
  ['node/2279487122', 'cinema', 'Соёмбо кинотеатр'],
  ['node/2314549032', 'museum', 'Булган аймгийн түүхийн музей'],
  ['node/2322722132', 'sport'],
  ['node/2337700069', 'culture'],
  ['node/2490707650', 'concert'],
  ['node/2492506137', 'cinema', 'Өргөө II кинотеатр'],
  ['node/3894589438', 'museum'],
  ['node/3894640464', 'cinema', 'Гэгээнтэн кинотеатр'],
  ['node/3900927040', 'cinema', 'Кинотеатр'],
  ['node/3900916697', 'sport'],
  ['node/3910634657', 'museum'],
  ['node/3910649696', 'culture', 'Боржигин дуу бүжгийн чуулга'],
  ['node/3910652443', 'sport'],
  ['node/3911063961', 'culture'],
  ['node/3893538021', 'concert', 'Төмөр замын дуу бүжгийн чуулга'],
  ['node/3931685857', 'culture'],
  ['node/4293551589', 'museum', 'Геологи, эрдэс баялгийн музей'],
  ['node/4424523795', 'cinema', 'iCinema'],
  ['node/4502513896', 'culture'],
  ['node/4504832231', 'museum', 'Сэлэнгэ аймгийн музей'],
  ['node/4565165789', 'entertainment'],
  ['node/4693499490', 'museum', 'Монголын Урчуудын эвлэлийн галерей'],
  ['node/4873084421', 'museum', 'Дашчирэв байгаль, түүхийн музей'],
  ['node/4919167621', 'cinema', 'Хүннү кинотеатр'],
  ['node/5006215122', 'cinema', 'Өргөө IMAX'],
  ['node/5015490496', 'entertainment'],
  ['node/5151506321', 'theatre', 'Казах драмын театр'],
  ['node/5700899521', 'museum'],
  ['node/5819670555', 'museum', 'Дархан-Уул аймгийн түүхийн музей'],
  ['node/6371761588', 'culture'],
  ['node/7847983627', 'event-hall'],
  ['node/8568506017', 'theatre'],
  ['node/10185817536', 'museum', 'Орхон музей'],
  ['node/11175762245', 'theatre'],
  ['node/11253083130', 'concert', 'Ган зам палас'],
  ['node/11361505861', 'culture', 'Зүүнбүрэн сумын соёлын төв'],
  ['node/11659229458', 'cinema'],
  ['node/12951709401', 'culture', 'Соёлын төв'],
  ['node/13723896040', 'entertainment'],
  ['node/3902479451', 'entertainment', 'Лазер Game Center'],
  ['way/169107696', 'theatre', 'Ховд аймгийн театр'],
  ['way/178171214', 'sport'],
  ['way/190249774', 'sport', 'Мандалговь цэнгэлдэх хүрээлэн'],
  ['way/198678430', 'park', 'Үндэсний соёл амралтын хүрээлэн'],
  ['way/219748545', 'museum', 'Занабазарын дүрслэх урлагийн музей'],
  ['way/219750741', 'culture', 'Хүүхдийн урлан бүтээх төв'],
  ['way/219975222', 'museum'],
  ['way/219975812', 'museum', 'Жуковын музей'],
  ['way/220134428', 'museum'],
  ['way/220525604', 'sport'],
  ['way/222320558', 'museum'],
  ['way/222584889', 'theatre', 'Хөгжимт драмын театр'],
  ['way/222587511', 'theatre'],
  ['way/222587513', 'museum', 'Өвөрхангай аймгийн музей'],
  ['way/222597592', 'sport', 'Цэнгэлдэх хүрээлэн'],
  ['way/222603459', 'sport', 'Цэнгэлдэх хүрээлэн'],
  ['way/222606756', 'culture'],
  ['way/222612684', 'museum', 'Сүхбаатар аймгийн угсаатны зүйн музей'],
  ['way/222614562', 'museum'],
  ['way/222617305', 'theatre'],
  ['way/224054624', 'museum'],
  ['way/224054628', 'theatre'],
  ['way/225760349', 'museum'],
  ['way/227744572', 'culture', 'Соёлын төв'],
  ['way/229362368', 'culture', 'Соёлын төв'],
  ['way/230723590', 'culture'],
  ['way/236503067', 'sport'],
  ['way/271049501', 'museum', 'Манзуширын музей'],
  ['way/302895254', 'cinema'],
  ['way/303147563', 'sport', 'Бөхийн өргөө'],
  ['way/320331773', 'culture'],
  ['way/332609006', 'sport', 'Наадам стадион'],
  ['way/385831630', 'sport', 'Төв цэнгэлдэх'],
  ['way/386122055', 'culture'],
  ['way/386643235', 'culture'],
  ['way/386659519', 'theatre'],
  ['way/387705738', 'sport', 'Замын-Үүд стадион'],
  ['way/387805729', 'sport', 'Төв цэнгэлдэх хүрээлэн'],
  ['way/388449192', 'sport'],
  ['way/422655975', 'sport', 'Цэнгэлдэх хүрээлэн'],
  ['way/422675978', 'museum'],
  ['way/437392774', 'theatre', 'Хөгжимт драмын театр'],
  ['way/437579469', 'museum'],
  ['way/439261995', 'culture'],
  ['way/439262283', 'culture'],
  ['way/549347808', 'museum', 'Баян-Өлгий аймгийн музей'],
  ['way/611472476', 'museum'],
  ['way/723328699', 'museum'],
  ['way/740856351', 'sport', 'Усан спортын төв'],
  ['way/760821037', 'park', 'Соёл амралтын хүрээлэн'],
  ['way/767462267', 'cinema', 'Өргөө кинотеатр'],
  ['way/778267967', 'sport'],
  ['way/801549715', 'sport'],
  ['way/802599821', 'park', 'Динозавртай парк'],
  ['way/802599839', 'theatre'],
  ['way/802612063', 'museum', 'Баянхонгорын байгалийн түүхийн музей'],
  ['way/803417143', 'park', 'Ховд парк'],
  ['way/819731780', 'cinema', 'Өргөө кинотеатр'],
  ['way/886611991', 'culture'],
  ['way/887088515', 'theatre'],
  ['way/890144344', 'museum', 'Музей'],
  ['way/892948962', 'culture', 'Хархорин сумын соёлын төв'],
  ['way/894881988', 'sport'],
  ['way/961119183', 'sport', 'МХХ-ны хөлбөмбөгийн төв'],
  ['way/1060211984', 'culture', 'Халзан сумын соёлын төв'],
  ['way/1075506545', 'museum', 'Эрдэнэсийн хүрээ уран бичлэг, урлагийн төв'],
  ['way/1157016068', 'theatre', 'Улаанбаатар төв амфитеатр'],
  ['way/1160592162', 'museum', 'Баянхонгорын түүх, угсаатны музей'],
  ['way/1364939813', 'park', 'Narhan Water Park'],
  ['way/1364949339', 'park', 'Barkhas Water Park'],
  ['way/1374062187', 'sport'],
  ['way/1378094028', 'sport'],
  ['way/1495767133', 'theatre'],
  ['way/1548549558', 'sport'],
  ['way/669481264', 'park', 'Үндэсний цэцэрлэгт хүрээлэн'],
  ['way/158557231', 'museum', 'Tsagaandarium галерей'],
  ['way/862469992', 'sport'],
  ['way/158493301', 'sport', 'Усан спорт сургалтын төв'],
]

/**
 * OSM-д байхгүй, хүн шалгасан баримтууд. Баримт бүр өөрийн эх сурвалж, төлөвтэй.
 * status: 'OFFICIAL' = байгууллагын өөрийн албан сайтад бичсэн; 'SOURCED' = гуравдагч эх сурвалж.
 */
export const facts = {
  'aic-steppe-arena': {
    capacity: { value: 2600, source: 'steppe-about', status: 'OFFICIAL', note: 'Бусад эх сурвалжид 3,600 гэсэн зөрүүтэй тоо бий. Албан сайтын тоог авав.' },
    address: { value: 'Хан-Уул дүүрэг, 8-р хороо, Архивчдын гудамж-761', source: 'steppe-about', status: 'OFFICIAL' },
    phone: { value: '+976 7777 1666', source: 'steppe-about', status: 'OFFICIAL' },
    email: { value: 'info@aicsteppearena.mn', source: 'steppe-about', status: 'OFFICIAL' },
    website: { value: 'https://www.steppearena.mn/', source: 'steppe-about', status: 'OFFICIAL' },
  },
  'tuv-tsengeldekh': {
    capacity: { value: 12500, source: 'wikipedia-stadium', status: 'SOURCED' },
  },
  'buyant-ukhaa': {
    capacity: { value: 5045, source: 'wikipedia-buyant', status: 'SOURCED' },
  },
  'bukhiin-urguu': {
    capacity: { value: 2500, source: 'wikipedia-bukh', status: 'SOURCED' },
  },
}

/** OSM-д бичигдсэн боловч CHECKED_AT өдөр хариу өгөөгүй (DNS олдоогүй) вэбсайтууд. Хэрэглэгчид харуулахгүй. */
export const deadWebsites = [
  'https://mongoliantheatremuseum.com/', // домэйны хугацаа дууссан, 2026-12-13
  'https://gec.mn/movies',
  'http://www.circusmongolia.mn',
  'http://museum.khovd.mn',
  'https://nhm.gov.mn/',
  'https://tsagaandarium.org/',
  'http://www.zanabazarfam.mn',
  'https://www.sport.gov.mn/', // гэрчилгээ нь өөр домэйных
  'https://www.opera-ballet.mn',
  'https://www.naturemuseum.mn',
  'https://www.jslgolf.mn',
  'https://www.altaitravel.mn/',
  'https://nomkhur.mn',
  'https://www.tsagaangol.com/booking',
  'https://stu.ub.gov.mn/', // холболт тогтоогүй
  'https://www.pl.ub.gov.mn/',
]

/** Байгууламж тус бүрийн загварын онцгой тохиргоо (slug эсвэл OSM ref-ээр). */
export const layoutOverrides = {
  // Гурван туршилтын газар: нэршил, зохион байгуулалт нь өөрийнх, хэмжээс нь DEMO.
  'tuv-tsengeldekh': 'tuv-tsengeldekh',
  'ug-arena': 'ug-arena',
  rtsnk: 'rtsnk',
  'aic-steppe-arena': 'ice-arena',
  'way/236503067': 'ice-arena',
  'node/3931685857': 'exhibition',
  'way/961119183': 'stadium',
  'way/1548549558': 'stadium',
  'node/4565165789': 'concert',
}

/** Хуучин жагсаалтад OSM холбоосгүй байсан, 2-р үе шатанд байршлаар нь таньсан газрууд. */
export const legacyRefs = {
  rtsnk: 'way/219766686',
  'khuukhdiin-ordon': 'way/155470317',
  'mongol-tuurgatan': 'way/798408096',
  'ulaanbaatar-palas': 'way/177861219',
  'bayankhongor-muzei': 'way/1160592162',
}

/** Нэг объект болох нь тогтоогдсон бичлэг: устгасан id → үлдсэн id. Хуучин холбоос ажилласаар байна. */
export const mergedIds = {
  'bayankhongoriin-tuukh-ugsaatnii-muzei': 'bayankhongor-muzei',
}

/** Wikidata (CC0) бичлэгийг манай газартай гараар холбосон нь. Нэр, байршлаар автоматаар таарсныг энд бичихгүй. */
export const wikidataLinks = {
  Q1451543: 'tuv-tsengeldekh', Q17059451: 'asa-arena', Q4155958: 'buyant-ukhaa', Q65066205: 'aic-steppe-arena', Q2154011: 'bukhiin-urguu',
  Q65406855: 'soyoliin-tuv-urguu', Q135650722: 'khentii-muzei', Q110363011: 'danzanravjaa-muzei', Q131446813: 'tuv-aimgiin-muzei',
  Q137969507: 'bayankhongor-muzei', Q130382522: 'rtsnk', Q559620: 'duuri-bujgiin-teatr', Q6899648: 'dramiin-teatr', Q6899660: 'teatriin-muzei',
  Q2093410: 'choijin-lam', Q2154176: 'undesnii-muzei', Q2154359: 'baigaliin-tuukhiin-muzei', Q120021719: 'chinggis-khaan-muzei',
  Q2154295: 'kharkhorum-muzei', Q31188106: 'khushuu-tsaidam', Q131583787: 'arkhangai-muzei', Q131578743: 'dundgovi-muzei',
  Q625912: 'way/862121656', Q28163470: 'way/178171214', Q126125101: 'way/386177910', Q131620712: 'way/224054624', Q133971682: 'way/223292023',
  Q133971711: 'way/533736893', Q134886273: 'way/892948962', Q4165428: 'way/222320738', Q16998259: 'node/6354792446', Q19615122: 'way/219975812',
  Q121811438: 'node/4504832231', Q128795563: 'way/1075506545', Q130272333: 'node/5819670555', Q130279325: 'way/853180807',
  Q130272275: 'node/5762799937', Q125847313: 'way/222612684',
}

/** OSM-д олдоогүй, Wikidata-д координаттай байсан газрууд: [Q, монгол нэр, төрлүүд]. */
export const fromWikidata = [
  ['Q131706865', 'Монгол-Японы төв', ['cultural-center']],
  ['Q131830882', 'Баян-Өлгий аймгийн Б.Ахтаны нэрэмжит төв номын сан', ['library']],
  ['Q131871869', 'Увс аймгийн музей', ['museum']],
  ['Q133933816', 'Говь-Алтай аймгийн төв цэнгэлдэх', ['stadium']],
  ['Q131573204', 'Говь-Алтай аймгийн музей', ['museum']],
  ['Q4165218', 'Рерихийн гэр музей', ['museum']],
  ['Q7537479', 'Sky Resort', ['resort']],
  ['Q25632809', 'Жонон хар морин хуурын музей', ['museum']],
  ['Q28163465', 'Эрчим цэнгэлдэх хүрээлэн', ['stadium']],
  ['Q97263144', 'Монголын угсаатны зүйн гэр музей', ['museum']],
  ['Q116986730', 'My Mongolia Park Stadium', ['stadium']],
  ['Q123347067', 'Монгол Арт Галерей', ['gallery']],
  ['Q125065762', 'Mongol63 Raceway', ['motor-sport']],
  ['Q125930332', 'Г.К.Жуковын музей (Дорнод)', ['museum']],
  ['Q129260826', 'Говийн байгаль, түүхийн музей', ['museum']],
  ['Q130279280', 'Дархан-Уул аймгийн төв номын сан', ['library']],
]

/** Нэг нэр, нэг сайтаар үйлчилдэг сүлжээ. Салбар бүр тусдаа venue хэвээр. */
export const organizations = [
  {
    id: 'urguu-cinema', name: 'Өргөө кинотеатр', website: 'https://www.urgoo.mn/',
    venues: ['urguu-kino', 'node/2492506137', 'node/5006215122', 'way/767462267', 'way/819731780'],
  },
]

/** Нүүр хуудсанд онцлох, 3D загвартай газрууд. */
export const featured = ['aic-steppe-arena', 'ug-arena', 'rtsnk', 'tuv-tsengeldekh', 'asa-arena', 'duuri-bujgiin-teatr']
