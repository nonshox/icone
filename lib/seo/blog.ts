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
