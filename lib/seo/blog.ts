export type BlogLocale = "en" | "ru" | "uz";
type Localized = Record<BlogLocale, string>;
export type BlogSection = { heading: Localized; paragraphs: Localized[] };

/**
 * Publication lifecycle. Only `published` is ever rendered publicly.
 * Unpublished articles live in `lib/seo/blog-drafts.ts`, never in
 * `BLOG_POSTS`, because the blog index is a client component and anything in
 * this module ships to the browser.
 */
export type BlogStatus = "draft" | "review" | "published" | "archived";

/** The four editorial pillars. */
export type BlogCategory = "hair" | "beard" | "local" | "business";

export type BlogPost = {
  slug: string;
  status: BlogStatus;
  published: string; // ISO date
  updated?: string; // ISO date; omit when unchanged
  author: string;
  category: BlogCategory;
  tags: string[];
  title: Localized;
  description: Localized;
  intro: Localized;
  sections: BlogSection[];
  takeaways: Localized[];
  /** Explicit related slugs; falls back to the same category. */
  related?: string[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "how-to-choose-barber-in-tashkent",
    status: "published",
    published: "2026-12-06",
    author: "icone",
    category: "local",
    tags: ["Toshkent", "sartarosh tanlash", "bron qilish"],
    title: {
      en: "How to choose a barber in Tashkent: a practical guide",
      ru: "Как выбрать барбера в Ташкенте: практический гид",
      uz: "Toshkentda sartaroshni qanday tanlash mumkin: amaliy qo'llanma",
    },
    description: {
      en: "Choose a barber in Tashkent with icone: check services, location, schedule, and profiles. Uzbek local platform with Uzbek, Russian, and English, plus easy Telegram sign-in.",
      ru: "Выбирайте барбера в Ташкенте на icone: услуги, локация, расписание, профиль. Узбекская платформа на узбекском, русском и английском с простым входом через Telegram.",
      uz: "Toshkentda sartaroshni icone orqali tanlang: xizmatlar, joylashuv, jadval va profillar. O‘zbekistonda yaratilgan platforma — o‘zbek, rus, ingliz tillarida, Telegram orqali oson kirish.",
    },
    intro: {
      en: "icone is an Uzbek local booking platform built for Tashkent. You can browse barbers, compare services, and book online in Uzbek, Russian, or English. Signing in is easy with Telegram, so you can focus on choosing the right barber.",
      ru: "icone — узбекская платформа для записи в Ташкенте. Смотрите барберов, сравнивайте услуги и записывайтесь онлайн на узбекском, русском или английском. Вход простой через Telegram.",
      uz: "icone — Toshkent uchun yaratilgan O‘zbekiston mahalliy bron platformasi. Sartaroshlarni ko‘ring, xizmatlarni solishtiring va o‘zbek, rus yoki ingliz tilida onlayn yoziling. Kirish Telegram orqali oson.",
    },
    sections: [
      {
        heading: {
          en: "Start with the service you need",
          ru: "Начните с нужной услуги",
          uz: "Kerakli xizmatdan boshlang",
        },
        paragraphs: [
          {
            en: "Decide what you want: haircut, beard trim, kids haircut, or styling. Clear service choice makes comparing barbers on icone faster and helps you pick the right time.",
            ru: "Определитесь: стрижка, борода, детская стрижка или укладка. Понятная услуга ускоряет сравнение барберов на icone и выбор времени.",
            uz: "Nima xohlayotganingizni aniqlang: soch olish, soqol, bolalar soch turmagi yoki styling. Aniq xizmat icone’da sartaroshlarni solishtirishni tezlashtiradi va to‘g‘ri vaqtni tanlashga yordam beradi.",
          },
          {
            en: "Use service pages to understand categories, then open booking to find available barbers in Tashkent.",
            ru: "Страницы услуг помогут понять категории, затем откройте запись, чтобы найти свободных барберов в Ташкенте.",
            uz: "Kategori-yalarni tushunish uchun xizmat sahifalaridan foydalaning, keyin Toshkentdagi mavjud sartaroshlarni topish uchun yozilishni oching.",
          },
        ],
      },
      {
        heading: {
          en: "Check location and convenience",
          ru: "Проверьте локацию и удобство",
          uz: "Joylashuv va qulaylikni tekshiring",
        },
        paragraphs: [
          {
            en: "Look at the district and address so your visit fits your day. For regular cuts, a convenient Tashkent location saves time.",
            ru: "Смотрите район и адрес, чтобы визит вписался в день. Для регулярных стрижек удобная локация в Ташкенте экономит время.",
            uz: "Tuman va manzilga qarang, tashrif kuningizga mos bo‘lsin. Muntazam soch olish uchun Toshkentda qulay joylashuv vaqtni tejaydi.",
          },
        ],
      },
      {
        heading: {
          en: "Look at the profile and details",
          ru: "Посмотрите профиль и детали",
          uz: "Profil va tafsilotlarni ko‘ring",
        },
        paragraphs: [
          {
            en: "A complete profile (services, schedule, info) builds trust. icone profiles are designed to be clear so you know what to expect before you book.",
            ru: "Полный профиль (услуги, расписание, информация) даёт уверенность. Профили icone сделаны понятными до записи.",
            uz: "To‘liq profil (xizmatlar, jadval, ma’lumot) ishonch beradi. icone profillari yozilishdan oldin nimani kutishni tushunishingiz uchun aniq qilinadi.",
          },
        ],
      },
      {
        heading: {
          en: "Book with easy Telegram sign-in",
          ru: "Записывайтесь с простым входом через Telegram",
          uz: "Telegram orqali oson kirish bilan yoziling",
        },
        paragraphs: [
          {
            en: "When you are ready, book online. icone uses Telegram for easy authentication, so confirming a visit is quick and connected to your account. You can switch languages anytime (Uzbek, Russian, English).",
            ru: "Когда готовы — записывайтесь онлайн. icone использует Telegram для простого входа: подтверждение быстрое и связано с аккаунтом. Язык можно менять в любой момент (узбекский, русский, английский).",
            uz: "Tayyor bo‘lsangiz, onlayn yoziling. icone kirish uchun Telegram’dan foydalanadi — tasdiqlash tez va hisobingizga bog‘langan. Tilni istalgan vaqtda almashtirasiz (o‘zbek, rus, ingliz).",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "icone is Uzbek local, available in Uzbek, Russian, and English.",
        ru: "icone — узбекская платформа на узбекском, русском и английском.",
        uz: "icone O‘zbekistonda yaratilgan, o‘zbek, rus va ingliz tillarida.",
      },
      {
        en: "Compare services, location, and profiles before booking.",
        ru: "Сравнивайте услуги, локацию и профили перед записью.",
        uz: "Yozilishdan oldin xizmatlar, joylashuv va profillarni solishtiring.",
      },
      {
        en: "Easy Telegram sign-in makes booking fast and simple.",
        ru: "Простой вход через Telegram делает запись быстрой.",
        uz: "Telegram orqali oson kirish yozilishni tez qiladi.",
      },
    ],
  },
  {
    slug: "how-to-book-barber-online-in-tashkent",
    status: "published",
    published: "2026-12-06",
    author: "icone",
    category: "local",
    tags: ["onlayn bron", "Telegram", "Toshkent"],
    title: {
      en: "How to book a barber online in Tashkent",
      ru: "Как записаться к барберу онлайн в Ташкенте",
      uz: "Toshkentda sartaroshga onlayn qanday yozilish mumkin",
    },
    description: {
      en: "Book a barber online in Tashkent with icone — an Uzbek local platform in Uzbek, Russian, and English. Easy Telegram sign-in, fast booking, clear times.",
      ru: "Запишитесь к барберу онлайн в Ташкенте через icone — узбекскую платформу на узбекском, русском и английском. Простой вход через Telegram и понятное бронирование.",
      uz: "icone bilan Toshkentda sartaroshga onlayn yoziling — O‘zbekistonda yaratilgan platforma, o‘zbek, rus va ingliz tillarida. Telegram orqali oson kirish va tez bron.",
    },
    intro: {
      en: "icone is built for Uzbekistan and helps you book a barber in Tashkent online in a few steps. The site and app are available in three languages (Uzbek, Russian, and English), and signing in is easy with Telegram — no long forms to fill.",
      ru: "icone создан для Узбекистана: быстро запишитесь к барберу в Ташкенте онлайн. Сайт и приложение доступны на трёх языках (узбекский, русский, английский), а вход простой — через Telegram, без длинных форм.",
      uz: "icone O‘zbekiston uchun yaratilgan va Toshkentda sartaroshga onlayn yozilishni bir necha qadamda osonlashtiradi. Sayt va ilova uch tilda (o‘zbek, rus, ingliz) ishlaydi, kirish esa Telegram orqali oson — uzun shakllarsiz.",
    },
    sections: [
      {
        heading: {
          en: "1. Open the booking page",
          ru: "1. Откройте страницу записи",
          uz: "1. Yozilish sahifasini oching",
        },
        paragraphs: [
          {
            en: "Start on the icone booking page. You can search by service or barber and see available options in Tashkent. icone is a local Uzbek platform focused on clear profiles and real availability.",
            ru: "Начните со страницы записи icone — узбекской платформы для Ташкента. Ищите по услуге или барберу и смотрите доступные варианты. Профили и слоты понятны и актуальны.",
            uz: "icone yozilish sahifasidan boshlang — Toshkentga mo‘ljallangan mahalliy platforma. Xizmat yoki sartarosh bo‘yicha qidirib, mavjud variantlarni ko‘ring. Profillar va vaqtlar aniq.",
          },
          {
            en: "If you already know what you need, service pages can help you pick the right category before booking.",
            ru: "Если уже знаете, что нужно, страницы услуг помогут выбрать категорию до записи.",
            uz: "Nima kerakligini bilsangiz, xizmat sahifalari yozilishdan oldin to‘g‘ri yo‘nalishni tanlashga yordam beradi.",
          },
        ],
      },
      {
        heading: {
          en: "2. Sign in easily with Telegram",
          ru: "2. Простой вход через Telegram",
          uz: "2. Telegram orqali oson kirish",
        },
        paragraphs: [
          {
            en: "icone uses Telegram for easy authentication. You can sign in quickly (often with one tap in the Telegram app flow) so you spend less time on forms and more time choosing your barber.",
            ru: "icone использует Telegram для удобной авторизации: быстрый вход (часто одним касанием в сценарии Telegram), без долгих форм.",
            uz: "icone kirish uchun Telegram’dan foydalanadi. Tez kirasiz (ko‘pincha Telegram oqimida bir bosish orqali), uzun shakllarsiz — vaqtni sartaroshni tanlashga sarflaysiz.",
          },
          {
            en: "Because icone supports Uzbek, Russian, and English, you can use the language that feels natural while booking.",
            ru: "Так как icone поддерживает узбекский, русский и английский, вы выбираете удобный язык при записи.",
            uz: "icone o‘zbek, rus va ingliz tillarini qo‘llab-quvvatlagani uchun yozilishda o‘zingizga qulay tilni tanlaysiz.",
          },
        ],
      },
      {
        heading: {
          en: "3. Choose a barber, service, and time",
          ru: "3. Выберите барбера, услугу и время",
          uz: "3. Sartarosh, xizmat va vaqtni tanlang",
        },
        paragraphs: [
          {
            en: "Open a barber profile to check services and details. Pick the service you need and select an available time slot that fits your day.",
            ru: "Откройте профиль барбера, проверьте услуги. Выберите нужную услугу и свободный слот под ваш день.",
            uz: "Sartarosh profilini ochib, xizmatlarni ko‘ring. Kerakli xizmatni tanlang va kuningizga mos bo‘sh vaqtni belgilang.",
          },
        ],
      },
      {
        heading: {
          en: "4. Confirm and track your visit",
          ru: "4. Подтвердите и отслеживайте визит",
          uz: "4. Tasdiqlang va tashrifni kuzating",
        },
        paragraphs: [
          {
            en: "After confirming, your visit appears in My visits. Telegram integration helps keep the flow connected to the account you use. If you need help, use the Help center or Support page.",
            ru: "После подтверждения визит появится в «Мои визиты». Интеграция с Telegram связывает запись с вашим аккаунтом. Помощь — в Центре помощи или Support.",
            uz: "Tasdiqlangandan so‘ng tashrif “Mening tashriflarim”da chiqadi. Telegram integratsiyasi hisob bilan bog‘liqlikni saqlaydi. Yordam uchun Yordam markazi yoki Support sahifasidan foydalaning.",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "icone is Uzbek local and works in Uzbek, Russian, and English.",
        ru: "icone — узбекская платформа, работает на узбекском, русском и английском.",
        uz: "icone O‘zbekistonda yaratilgan, o‘zbek, rus va ingliz tillarida ishlaydi.",
      },
      {
        en: "Easy sign-in with Telegram means fewer forms and faster booking.",
        ru: "Простой вход через Telegram — меньше форм, быстрее запись.",
        uz: "Telegram orqali oson kirish — kam forma, tezroq bron.",
      },
      {
        en: "Choose service, time, confirm, then track visits in My visits.",
        ru: "Выберите услугу и время, подтвердите, отслеживайте в «Мои визиты».",
        uz: "Xizmat va vaqtni tanlang, tasdiqlang, keyin “Mening tashriflarim”da kuzating.",
      },
    ],
  },
  {
    slug: "barber-visit-tips-tashkent",
    status: "published",
    published: "2026-12-06",
    author: "icone",
    category: "beard",
    tags: ["tashrifga tayyorgarlik", "sartarosh", "maslahat"],
    title: {
      en: "What to know before your barber visit in Tashkent",
      ru: "Что учесть перед визитом к барберу в Ташкенте",
      uz: "Toshkentda sartaroshga borishdan oldin nimalarni bilish kerak",
    },
    description: {
      en: "Tips for your Tashkent barber visit: pick the right service, arrive on time, and book easily on icone — Uzbek local, 3 languages, Telegram sign-in.",
      ru: "Советы перед визитом к барберу в Ташкенте: правильная услуга, пунктуальность и удобная запись на icone (Узбекистан, три языка, вход через Telegram).",
      uz: "Toshkentda sartaroshga borish maslahatlari: to‘g‘ri xizmat, o‘z vaqtida kelish va icone’da oson yozilish — O‘zbek mahalliy, 3 til, Telegram kirish.",
    },
    intro: {
      en: "icone is built for Uzbekistan to make barber visits simple in Tashkent. Prepare a bit before your appointment, use the platform in Uzbek, Russian, or English, and sign in easily with Telegram to keep booking fast.",
      ru: "icone создан для Узбекистана, чтобы визиты к барберам в Ташкенте были проще. Подготовьтесь заранее, пользуйтесь сайтом на узбекском, русском или английском и входите через Telegram для быстрой записи.",
      uz: "icone O‘zbekiston uchun yaratilgan: Toshkentda sartarosh tashriflarini osonlashtiradi. Tashrifdan oldin tayyorlaning, platformadan o‘zbek, rus yoki ingliz tilida foydalaning va Telegram orqali oson kirib, yozilishni tezlashtiring.",
    },
    sections: [
      {
        heading: {
          en: "Know the result you want",
          ru: "Понимайте, какой результат нужен",
          uz: "Qanday natija xohlayotganingizni biling",
        },
        paragraphs: [
          {
            en: "Think about the style or length before you go. A reference photo helps your barber understand your expectation quickly.",
            ru: "Подумайте о стиле или длине заранее. Фото-пример помогает барберу быстрее понять ожидания.",
            uz: "Bormasdan oldin uslub yoki uzunlikni o‘ylab qo‘ying. Namuna rasm sartaroshga kutganingizni tez tushunishga yordam beradi.",
          },
        ],
      },
      {
        heading: {
          en: "Choose the right service on icone",
          ru: "Выберите правильную услугу на icone",
          uz: "icone’da to‘g‘ri xizmatni tanlang",
        },
        paragraphs: [
          {
            en: "Pick haircut, beard trim, combo, kids haircut, or styling when booking. Clear service selection helps the barber plan time and avoids confusion.",
            ru: "При записи выбирайте стрижку, бороду, комбо, детскую стрижку или укладку. Это помогает спланировать время и избежать путаницы.",
            uz: "Yozilganda soch olish, soqol, combo, bolalar soch turmagi yoki stylingni tanlang. Bu vaqtni rejalashga yordam beradi va chalkashlikni oldini oladi.",
          },
        ],
      },
      {
        heading: { en: "Arrive on time", ru: "Приходите вовремя", uz: "O‘z vaqtida boring" },
        paragraphs: [
          {
            en: "Being on time keeps the schedule smooth. If you booked online on icone, recheck the time in My visits before you leave.",
            ru: "Пунктуальность сохраняет график. Если записались на icone, перепроверьте время в «Мои визиты» перед выходом.",
            uz: "O‘z vaqtida kelish jadvalni muvozanatda ushlaydi. icone’da onlayn yozilgan bo‘lsangiz, chiqishdan oldin “Mening tashriflarim”da vaqtni tekshiring.",
          },
        ],
      },
      {
        heading: {
          en: "Easy booking with Telegram and three languages",
          ru: "Удобная запись: Telegram и три языка",
          uz: "Telegram va uch til bilan oson yozilish",
        },
        paragraphs: [
          {
            en: "icone offers easy authentication via Telegram so you confirm visits quickly. The interface is available in Uzbek, Russian, and English — pick the language you prefer in the header.",
            ru: "icone даёт простой вход через Telegram для быстрой записи. Интерфейс на узбекском, русском и английском — выберите язык в шапке сайта.",
            uz: "icone Telegram orqali oson kirishni taklif qiladi — tashriflarni tez tasdiqlaysiz. Interfeys o‘zbek, rus va ingliz tillarida — menyudan tilni tanlang.",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "Prepare your desired style and choose the correct service.",
        ru: "Определите стиль и выберите правильную услугу.",
        uz: "Kerakli uslubni belgilang va to‘g‘ri xizmatni tanlang.",
      },
      {
        en: "icone is Uzbek local with Uzbek, Russian, and English support.",
        ru: "icone — узбекская платформа с тремя языками.",
        uz: "icone O‘zbek mahalliy platformasi, uch tilda ishlaydi.",
      },
      {
        en: "Telegram sign-in keeps booking quick; arrive on time.",
        ru: "Вход через Telegram ускоряет запись; приходите вовремя.",
        uz: "Telegram kirish yozilishni tezlashtiradi; o‘z vaqtida boring.",
      },
    ],
  },
  {
    slug: "tashkentda-sartarosh-narxlari",
    status: "published",
    published: "2026-12-06",
    author: "icone",
    category: "local",
    tags: ["narxlar", "Toshkent", "solishtirish"],
    title: {
      en: "Barber prices in Tashkent: what to check before booking",
      ru: "Цены барберов в Ташкенте: что проверить перед записью",
      uz: "Toshkentda sartarosh narxlari: yozilishdan oldin nima tekshirish kerak",
    },
    description: {
      en: "Barber prices in Tashkent explained. Compare services on icone (Uzbek local, Uzbek/Russian/English), see clear prices, and book easily with Telegram sign-in.",
      ru: "Цены барберов в Ташкенте: сравнивайте услуги на icone (узбекская платформа, три языка), смотрите цену и записывайтесь легко через Telegram.",
      uz: "Toshkentda sartarosh narxlari: icone’da (O‘zbekiston mahalliy, o‘zbek/rus/ingliz) xizmatlarni solishtiring, aniq narxni ko‘ring va Telegram orqali oson yoziling.",
    },
    intro: {
      en: "icone is a Uzbek local platform for booking barbers in Tashkent. Prices vary by service, barber, and district, but icone shows clear information in Uzbek, Russian, or English so you can compare before booking. Signing in is easy with Telegram.",
      ru: "icone — узбекская платформа для записи к барберам в Ташкенте. Цены зависят от услуги, мастера и района, но на icone всё понятно на узбекском, русском или английском. Вход простой через Telegram.",
      uz: "icone — Toshkentda sartaroshga yozilish uchun O‘zbekiston mahalliy platformasi. Narxlar xizmat, sartarosh va tumanga qarab farq qiladi, lekin icone’da ma’lumot o‘zbek, rus yoki ingliz tilida aniq ko‘rsatiladi. Kirish Telegram orqali oson.",
    },
    sections: [
      {
        heading: {
          en: "What affects the price",
          ru: "Что влияет на цену",
          uz: "Narxga nima ta'sir qiladi",
        },
        paragraphs: [
          {
            en: "Price depends on the service (haircut, beard trim, kids, styling), experience, and location in Tashkent. On icone, listed prices are clear and there are no hidden booking fees.",
            ru: "Цена зависит от услуги, опыта и района Ташкента. На icone цены понятны, скрытых комиссий за запись нет.",
            uz: "Narx xizmat, tajriba va Toshkentdagi joylashuvga bog‘liq. icone’da ko‘rsatilgan narxlar aniq va yashirin yozilish to‘lovlari yo‘q.",
          },
        ],
      },
      {
        heading: {
          en: "Compare on icone",
          ru: "Сравнивайте на icone",
          uz: "icone’da solishtiring",
        },
        paragraphs: [
          {
            en: "Browse barbers, view services and prices, check schedules and locations, then book a time. Use Uzbek, Russian, or English interface and sign in easily with Telegram when you are ready.",
            ru: "Смотрите барберов, услуги и цены, расписание и районы, затем записывайтесь. Интерфейс на трёх языках, вход через Telegram — быстро.",
            uz: "Sartaroshlarni ko‘ring, xizmat va narxlarni, jadval va joylashuvni ko‘rib chiqing, keyin vaqtga yoziling. Uch tilda interfeys, tayyor bo‘lsangiz Telegram orqali oson kiring.",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "icone is Uzbek local with three languages and clear pricing.",
        ru: "icone — узбекская платформа, три языка, понятные цены.",
        uz: "icone O‘zbek mahalliy platformasi, uch til va aniq narxlar.",
      },
      {
        en: "Check service, price, schedule, and location before booking.",
        ru: "Перед записью проверьте услугу, цену, расписание и локацию.",
        uz: "Yozilishdan oldin xizmat, narx, jadval va joylashuvni tekshiring.",
      },
      {
        en: "Easy Telegram sign-in helps you book quickly and track visits.",
        ru: "Простой вход через Telegram ускоряет запись и отслеживание визитов.",
        uz: "Telegram orqali oson kirish tez yozish va tashriflarni kuzatishga yordam beradi.",
      },
    ],
  },
  {
    slug: "fade-turlari-low-mid-high-skin",
    status: "published",
    published: "2026-12-12",
    author: "icone",
    category: "hair",
    tags: ["fade", "soch turmagi", "Toshkent"],
    title: {
      en: "Low, mid or high fade? How to choose",
      ru: "Low, mid или high fade? Как выбрать",
      uz: "Low, mid yoki high fade? Qanday tanlash",
    },
    description: {
      en: "Fade types explained: low, mid, high and skin fade, who each suits and how much maintenance they need. Book a fade in Tashkent on icone.",
      ru: "Виды фейда: low, mid, high и skin fade, кому подходит и сколько ухода требует каждый. Запишитесь на фейд в Ташкенте на icone.",
      uz: "Fade turlari: low, mid, high va skin fade, qaysi biri kimga mos va qancha parvarish talab qiladi. Toshkentda icone orqali fade olishga yoziling.",
    },
    intro: {
      en: "A fade is the transition between very short sides and a longer top. The type name is simply where that transition starts. Choosing one is a short conversation about your hair, your face and how often you want to visit a barber.",
      ru: "Фейд — это переход от очень коротких боков к более длинному верху. Название типа означает, где начинается этот переход. Выбор — короткий разговор о волосах, лице и том, как часто вы готовы ходить к барберу.",
      uz: "Fade — juda qisqa yonlardan uzunroq tepaga o‘tish. Tur nomi shu o‘tish qayerdan boshlanishini bildiradi. Tanlov sochingiz, yuzingiz va sartaroshga qanchalik tez-tez borishingiz haqidagi qisqa suhbatdir.",
    },
    sections: [
      {
        heading: { en: "What a fade actually is", ru: "Что такое фейд", uz: "Fade aslida nima?" },
        paragraphs: [
          {
            en: "The barber uses clippers with different guards to blend the hair from short at the bottom to longer at the top. A good fade has no visible line: the length changes gradually.",
            ru: "Барбер машинкой с разными насадками сводит волосы от коротких внизу к более длинным сверху. Хороший фейд не имеет видимой линии: длина меняется постепенно.",
            uz: "Sartarosh turli nasadkalar bilan sochni pastda qisqa, tepada uzunroq qilib aralashtiradi. Yaxshi fadeda ko‘rinadigan chiziq bo‘lmaydi: uzunlik asta-sekin o‘zgaradi.",
          },
          {
            en: "The same haircut can look completely different depending on where the fade starts, so agree on the type before the clippers start.",
            ru: "Одна и та же стрижка выглядит по-разному в зависимости от того, где начинается фейд, поэтому договоритесь о типе заранее.",
            uz: "Bir xil turmak fade qayerdan boshlanishiga qarab butunlay boshqacha ko‘rinadi, shuning uchun mashina boshlanishidan oldin turini kelishib oling.",
          },
        ],
      },
      {
        heading: { en: "Low fade", ru: "Low fade", uz: "Low fade" },
        paragraphs: [
          {
            en: "The transition starts just above the ear. It is the most conservative option, works in any workplace and grows out gracefully. If it is your first fade, start here.",
            ru: "Переход начинается чуть выше уха. Самый консервативный вариант: уместен в любой обстановке и аккуратно отрастает. Для первого фейда начните с него.",
            uz: "O‘tish quloq ustidan boshlanadi. Eng konservativ variant: har qanday muhitda mos va o‘sganda ham tartibli ko‘rinadi. Birinchi fade bo‘lsa, shundan boshlang.",
          },
        ],
      },
      {
        heading: { en: "Mid fade", ru: "Mid fade", uz: "Mid fade" },
        paragraphs: [
          {
            en: "The transition sits around the temple. It is the balanced default: clearly a fade, still flexible for work and formal occasions. Most people look good with a mid fade.",
            ru: "Переход проходит примерно на уровне виска. Сбалансированный вариант по умолчанию: фейд заметен, но уместен на работе и на официальных встречах. Большинству идёт mid fade.",
            uz: "O‘tish chakka atrofida bo‘ladi. Muvozanatli standart: fade aniq ko‘rinadi, lekin ish va rasmiy holatlar uchun ham mos. Ko‘pchilikka mid fade yarashadi.",
          },
        ],
      },
      {
        heading: { en: "High fade", ru: "High fade", uz: "High fade" },
        paragraphs: [
          {
            en: "The transition starts higher, near the crown. It is bolder and makes the top look longer, but it grows out fastest and needs more frequent visits to stay sharp.",
            ru: "Переход начинается выше, ближе к макушке. Смелее, верх кажется длиннее, но отрастает быстрее и требует более частых визитов.",
            uz: "O‘tish yuqoridan, tojga yaqinroq boshlanadi. Dadilroq, tepa uzunroq ko‘rinadi, lekin tezroq o‘sadi va aniq ko‘rinishi uchun tez-tez tashrif talab qiladi.",
          },
        ],
      },
      {
        heading: { en: "Skin fade", ru: "Skin fade", uz: "Skin fade" },
        paragraphs: [
          {
            en: "The bottom is shaved to the skin and blended upward. It is the sharpest look and the least forgiving: any growth shows. It suits short tops and people who shave often.",
            ru: "Низ сбривается до кожи и сводится вверх. Самый резкий вид и самый требовательный: любой отросток заметен. Подходит для короткого верха и тем, кто часто бреется.",
            uz: "Pastki qism terigacha qiriladi va yuqoriga aralashtiriladi. Eng aniq ko‘rinish va eng talabchan: har qanday o‘sish seziladi. Qisqa tepa va tez-tez qirqintiradiganlarga mos.",
          },
        ],
      },
      {
        heading: {
          en: "How to choose",
          ru: "Как выбрать",
          uz: "Qanday tanlash kerak",
        },
        paragraphs: [
          {
            en: "For a first visit, a low or mid fade is the safest. If your hair grows fast, a lower fade stays tidy longer. If your top is short and your face is round, a higher fade can add height. Bring a photo and say where you want the fade to start, not just ‘a fade’.",
            ru: "Для первого визита безопаснее low или mid fade. Если волосы быстро растут, низкий фейд дольше выглядит аккуратно. Если верх короткий, а лицо круглое, более высокий фейд добавит высоты. Принесите фото и скажите, где должен начинаться переход, а не просто «фейд».",
            uz: "Birinchi tashrif uchun low yoki mid fade eng xavfsiz. Sochingiz tez o‘ssa, pastroq fade uzoqroq tartibli qoladi. Tepa qisqa va yuzingiz dumaloq bo‘lsa, yuqoriroq fade balandlik qo‘shadi. Rasm olib keling va shunchaki ‘fade’ emas, o‘tish qayerdan boshlanishini ayting.",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "Low fade is the most conservative; mid fade is the balanced default.",
        ru: "Low fade — самый консервативный, mid fade — сбалансированный вариант.",
        uz: "Low fade eng konservativ, mid fade muvozanatli standart.",
      },
      {
        en: "Higher fades look bolder but grow out faster.",
        ru: "Высокий фейд смелее, но быстрее отрастает.",
        uz: "Yuqori fade dadilroq ko‘rinadi, lekin tezroq o‘sadi.",
      },
      {
        en: "Say where the fade should start and bring a reference photo.",
        ru: "Скажите, где должен начинаться фейд, и принесите фото-пример.",
        uz: "Fade qayerdan boshlanishini ayting va namuna rasm olib keling.",
      },
    ],
  },
  {
    slug: "yuz-shakliga-mos-soch-turmagi",
    status: "published",
    published: "2026-12-12",
    author: "icone",
    category: "hair",
    tags: ["yuz shakli", "soch turmagi", "sartarosh"],
    title: {
      en: "Hairstyle by face shape: a practical guide",
      ru: "Стрижка по форме лица: практический гид",
      uz: "Yuz shakliga mos soch turmagi: amaliy qo‘llanma",
    },
    description: {
      en: "How to pick a men's haircut for oval, round, square, long or heart-shaped faces, what to tell your barber, and how to book in Tashkent.",
      ru: "Как выбрать мужскую стрижку для овального, круглого, квадратного, вытянутого лица или лица-сердца, что сказать барберу и как записаться в Ташкенте.",
      uz: "Oval, dumaloq, kvadrat, uzunchoq yoki yurak shaklidagi yuz uchun erkaklar soch turmagi qanday tanlanadi, sartaroshga nima aytish kerak va Toshkentda qanday yozilish mumkin.",
    },
    intro: {
      en: "Face shape is not a rule, it is a shortcut. It helps you describe what you want and helps your barber suggest a cut that balances your proportions. The right haircut is the one you can maintain and feel good in.",
      ru: "Форма лица — не правило, а подсказка. Она помогает описать желаемое и барберу предложить стрижку, которая уравновесит пропорции. Правильная стрижка — та, которую вы можете поддерживать и в которой чувствуете себя хорошо.",
      uz: "Yuz shakli qoida emas, yordamchi belgi. U xohlaganingizni tushuntirishga va sartaroshga proporsiyalaringizni muvozanatlaydigan turmak taklif qilishga yordam beradi. To‘g‘ri turmak — o‘zingiz parvarishlay oladigan va o‘zingizni yaxshi his qiladigan turmak.",
    },
    sections: [
      {
        heading: {
          en: "Find your shape first",
          ru: "Сначала определите форму",
          uz: "Avval shaklni aniqlang",
        },
        paragraphs: [
          {
            en: "Tie your hair back or wet it flat and look straight in a mirror. Compare the width of your forehead, cheekbones and jaw. Width and length decide the family: longer than wide (oval, long), close to equal (round, square), wider forehead (heart).",
            ru: "Соберите волосы или намочите и пригладьте, смотрите прямо в зеркало. Сравните ширину лба, скул и челюсти. Ширина и длина определяют группу: длиннее, чем шире (овал, вытянутое), почти равны (круглое, квадратное), шире лоб (сердце).",
            uz: "Sochni orqaga bog‘lang yoki ho‘llab yotqizib, to‘g‘ri oynaga qarang. Peshingiz, yonoq suyagi va jag‘ingiz kengligini solishtiring. Kenglik va uzunlik guruhni belgilaydi: kenglikdan uzunroq (oval, uzunchoq), deyarli teng (dumaloq, kvadrat), peshona kengroq (yurak).",
          },
        ],
      },
      {
        heading: { en: "Oval face", ru: "Овальное лицо", uz: "Oval yuz" },
        paragraphs: [
          {
            en: "Most cuts work. Keep some volume on top and avoid covering your whole forehead with a heavy fringe. A classic side part or a textured crop are safe choices.",
            ru: "Подходит почти всё. Оставьте объём сверху и не закрывайте весь лоб тяжёлой чёлкой. Классический пробор или текстурная стрижка — безопасный выбор.",
            uz: "Deyarli hamma turmak mos. Tepada hajm qoldiring va butun peshonani og‘ir chashka bilan yopmang. Klassik yon bo‘linish yoki teksturali turmak xavfsiz tanlov.",
          },
        ],
      },
      {
        heading: { en: "Round face", ru: "Круглое лицо", uz: "Dumaloq yuz" },
        paragraphs: [
          {
            en: "Add height and keep the sides shorter. A high fade, quiff or short pompadour lengthens the face visually. Avoid wide, flat styles and a full, round beard.",
            ru: "Добавьте высоту и держите бока короче. Высокий фейд, квифф или короткий помпадур визуально удлиняют лицо. Избегайте широких плоских форм и круглой густой бороды.",
            uz: "Balandlik qo‘shing va yonlarni qisqaroq tuting. Yuqori fade, kivff yoki qisqa pompadur yuzni vizual uzaytiradi. Keng, yassi uslublar va dumaloq qalin soqoldan qoching.",
          },
        ],
      },
      {
        heading: { en: "Square face", ru: "Квадратное лицо", uz: "Kvadrat yuz" },
        paragraphs: [
          {
            en: "Strong jaw, so soften the corners rather than emphasizing them. Textured tops, a side part or a short beard work well. Very sharp geometric lines can look heavy.",
            ru: "Сильная челюсть: смягчайте углы, а не подчёркивайте их. Текстурный верх, пробор или короткая борода подойдут. Очень резкие геометрические линии могут выглядеть тяжело.",
            uz: "Jag‘ kuchli: burchaklarni ta’kidlash emas, yumshatish kerak. Teksturali tepa, yon bo‘linish yoki qisqa soqol yarashadi. Juda o‘tkir geometrik chiziqlar og‘ir ko‘rinishi mumkin.",
          },
        ],
      },
      {
        heading: { en: "Long face", ru: "Вытянутое лицо", uz: "Uzunchoq yuz" },
        paragraphs: [
          {
            en: "Keep length on the sides and avoid too much height on top. A fringe, a side part or a medium-length style balances the face. A beard can add width at the jaw.",
            ru: "Оставляйте длину по бокам и избегайте чрезмерной высоты сверху. Чёлка, пробор или средняя длина уравновешивают лицо. Борода добавит ширины на уровне челюсти.",
            uz: "Yonlarda uzunlik qoldiring va tepada ortiqcha balandlikdan qoching. Chashka, yon bo‘linish yoki o‘rta uzunlik yuzni muvozanatlaydi. Soqol jag‘da kenglik qo‘shadi.",
          },
        ],
      },
      {
        heading: { en: "Heart-shaped face", ru: "Лицо-сердце", uz: "Yurak shaklidagi yuz" },
        paragraphs: [
          {
            en: "Wider forehead, narrower chin. A medium top with some softness and a slightly fuller beard at the jaw balances it. Avoid very tight sides with a very wide top.",
            ru: "Широкий лоб, узкий подбородок. Средний верх с мягкостью и чуть более полная борода на челюсти уравновесят. Избегайте очень узких боков с очень широким верхом.",
            uz: "Keng peshona, tor iyak. Yumshoq o‘rta tepa va jag‘da biroz to‘liqroq soqol muvozanatlaydi. Juda tor yon va juda keng tepadan qoching.",
          },
        ],
      },
      {
        heading: {
          en: "What to tell your barber",
          ru: "Что сказать барберу",
          uz: "Sartaroshga nima aytish kerak",
        },
        paragraphs: [
          {
            en: "Describe your daily routine, not only the photo: how much time you style in the morning, whether you wear a hat, how often you can visit. A cut that fits your life looks better than one that only looks good in the chair.",
            ru: "Расскажите о режиме, а не только показывайте фото: сколько минут утром укладываете, носите ли шапку, как часто можете приходить. Стрижка, которая подходит вашей жизни, выглядит лучше той, что хороша только в кресле.",
            uz: "Faqat rasm emas, kundalik tartibingizni ayting: ertalab qancha vaqt styling qilasiz, shlyapa kiyasizmi, qanchalik tez-tez kela olasiz. Hayotingizga mos turmak faqat kresloda chiroyli ko‘rinadigan turmakdan yaxshiroq.",
          },
        ],
      },
    ],
    takeaways: [
      {
        en: "Face shape is a shortcut for describing a cut, not a strict rule.",
        ru: "Форма лица — подсказка для описания стрижки, а не строгое правило.",
        uz: "Yuz shakli turmakni tushuntirish uchun yordamchi belgi, qat’iy qoida emas.",
      },
      {
        en: "Round faces gain from height; long faces from width on the sides.",
        ru: "Круглому лицу поможет высота, вытянутому — ширина по бокам.",
        uz: "Dumaloq yuzga balandlik, uzunchoq yuzga yonlardagi kenglik yordam beradi.",
      },
      {
        en: "Tell the barber your styling time and routine, not just a photo.",
        ru: "Скажите барберу о времени на укладку и режиме, а не только показывайте фото.",
        uz: "Sartaroshga faqat rasm emas, styling vaqti va tartibingizni ham ayting.",
      },
    ],
  },
];

export const BLOG_CATEGORIES: readonly { slug: BlogCategory; labelKey: string }[] = [
  { slug: "hair", labelKey: "blog.category.hair" },
  { slug: "beard", labelKey: "blog.category.beard" },
  { slug: "local", labelKey: "blog.category.local" },
  { slug: "business", labelKey: "blog.category.business" },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

/** A public URL for a post. The route is `/blogs`, matching the existing app. */
export function blogPostPath(slug: string): string {
  return `/blogs/${encodeURIComponent(slug)}`;
}

export function blogCategoryPath(slug: string): string {
  return `/blogs/category/${encodeURIComponent(slug)}`;
}

/** The publication gate. Only `published` content leaves the server. */
export function publicPosts(posts: readonly BlogPost[]): BlogPost[] {
  return posts.filter((post) => post.status === "published");
}

export function postsInCategory(category: string): BlogPost[] {
  return BLOG_POSTS.filter((post) => post.category === category);
}

export function categoryLabelKey(slug: string): string {
  return BLOG_CATEGORIES.find((category) => category.slug === slug)?.labelKey ?? "blog.title";
}

/**
 * Related reading: explicit links first, then the same pillar, then the newest
 * other posts. Never returns the current post.
 */
export function relatedPosts(post: BlogPost, limit = 2): BlogPost[] {
  const bySlug = new Map(BLOG_POSTS.map((item) => [item.slug, item]));
  const chosen: BlogPost[] = [];
  const add = (item: BlogPost | undefined) => {
    if (!item || item.slug === post.slug || chosen.some((c) => c.slug === item.slug)) return;
    if (chosen.length < limit) chosen.push(item);
  };
  (post.related ?? []).forEach((slug) => add(bySlug.get(slug)));
  BLOG_POSTS.filter((item) => item.category === post.category).forEach(add);
  BLOG_POSTS.forEach(add);
  return chosen;
}

function postText(post: BlogPost, locale: BlogLocale): string {
  return [
    post.intro[locale],
    ...post.sections.flatMap((section) => [
      section.heading[locale],
      ...section.paragraphs.map((paragraph) => paragraph[locale]),
    ]),
    ...post.takeaways.map((item) => item[locale]),
  ].join(" ");
}

/** Approximate reading time (200 words per minute) for one locale. */
export function readingMinutes(post: BlogPost, locale: BlogLocale = "uz"): number {
  const words = postText(post, locale).trim().split(/\s+/u).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function blogText(value: Localized, locale: BlogLocale): string {
  return value[locale] || value.uz;
}
