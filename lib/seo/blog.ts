export type BlogLocale = "en" | "ru" | "uz";
type Localized = Record<BlogLocale, string>;
export type BlogSection = { heading: Localized; paragraphs: Localized[] };
export type BlogPost = {
  slug: string;
  published: string; // ISO date
  title: Localized;
  description: Localized;
  intro: Localized;
  sections: BlogSection[];
  takeaways: Localized[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "how-to-choose-barber-in-tashkent",
    published: "2026-12-06",
    title: {
      en: "How to choose a barber in Tashkent: a practical guide",
      ru: "Как выбрать барбера в Ташкенте: практический гид",
      uz: "Toshkentda sartaroshni qanday tanlash mumkin: amaliy qo'llanma",
    },
    description: {
      en: "A practical guide to choosing a barber in Tashkent. Learn what to check before booking: services, location, schedule, and profile details.",
      ru: "Практический гид по выбору барбера в Ташкенте: на что смотреть перед записью — услуги, локация, расписание и профиль.",
      uz: "Toshkentda sartarosh tanlash bo'yicha amaliy qo'llanma: yozilishdan oldin xizmatlar, joylashuv, jadval va profilga nima uchun e'tibor berish kerak.",
    },
    intro: {
      en: "Choosing the right barber saves time and helps you get the result you want. If you are looking for a barber in Tashkent, a few simple checks before booking can make the visit much easier.",
      ru: "Правильный выбор барбера экономит время и помогает получить ожидаемый результат. Если вы ищете барбера в Ташкенте, несколько простых проверок перед записью сделают визит проще.",
      uz: "To'g'ri sartaroshni tanlash vaqtni tejaydi va kutilgan natijani olishga yordam beradi. Toshkentda sartarosh qidiryapsizmi, yozilishdan oldin bir nechta oddiy tekshiruv tashrifni ancha oson qiladi.",
    },
    sections: [
      {
        heading: { en: "Start with the service you need", ru: "Начните с нужной услуги", uz: "Kerakli xizmatdan boshlang" },
        paragraphs: [
          { en: "Before choosing a barber, be clear about the service: a haircut, beard trim, kids haircut, or styling. When the service is clear, it is easier to compare barbers and pick the right time slot.", ru: "Перед выбором барбера определитесь с услугой: стрижка, борода, детская стрижка или укладка. Когда услуга понятна, проще сравнить барберов и выбрать подходящее время.", uz: "Sartarosh tanlashdan oldin xizmatni aniqlang: soch olish, soqol, bolalar soch turmagi yoki styling. Xizmat aniq bo'lsa, sartaroshlarni solishtirish va mos vaqtni tanlash osonroq bo'ladi." },
          { en: "On icone, you can browse services first and then open booking to find a barber who offers what you need.", ru: "На icone можно сначала посмотреть услуги, а затем открыть запись и найти барбера, который предлагает нужное.", uz: "icone'da avval xizmatlarni ko'rib, keyin yozilish sahifasini ochib, sizga kerakli xizmatni taklif qiladigan sartaroshni topishingiz mumkin." },
        ],
      },
      {
        heading: { en: "Check location and convenience", ru: "Проверьте локацию и удобство", uz: "Joylashuv va qulaylikni tekshiring" },
        paragraphs: [
          { en: "A good barber is also a convenient one. Look at the district and address so you can plan your visit without stress. For regular haircuts, a nearby barber in Tashkent can save you a lot of time.", ru: "Хороший барбер — это ещё и удобный барбер. Посмотрите район и адрес, чтобы спланировать визит без спешки. Для регулярных стрижек барбер рядом в Ташкенте экономит много времени.", uz: "Yaxshi sartarosh — bu qulay sartarosh ham. Tashrifni shoshilinch rejasiz qilish uchun tuman va manzilga e'tibor bering. Muntazam soch olish uchun Toshkentda yaqin sartarosh ko'p vaqt tejaydi." },
        ],
      },
      {
        heading: { en: "Look at the profile and details", ru: "Посмотрите профиль и детали", uz: "Profil va tafsilotlarni ko'ring" },
        paragraphs: [
          { en: "A clear profile helps you trust your choice. Check the barber's name, services, and available information before booking. If a profile is complete, it is usually easier to understand what to expect.", ru: "Понятный профиль помогает увереннее выбрать. Перед записью проверьте имя барбера, услуги и доступную информацию. Если профиль заполнен, проще понять, чего ожидать.", uz: "Aniq profil tanlovga ishonch beradi. Yozilishdan oldin sartarosh ismi, xizmatlari va mavjud ma'lumotlarni tekshiring. Profil to'liq bo'lsa, nimani kutish kerakligini tushunish osonroq bo'ladi." },
        ],
      },
      {
        heading: { en: "Book a time that fits your day", ru: "Выберите время под свой день", uz: "Kuningizga mos vaqtni tanlang" },
        paragraphs: [
          { en: "The best booking is the one that fits your schedule. Check available times and choose a slot you can comfortably make. Online booking helps avoid back-and-forth messages and makes the plan clear.", ru: "Лучшая запись — та, которая подходит под ваш график. Проверьте свободное время и выберите слот, на который вы спокойно успеете. Онлайн-запись убирает лишние переписки и делает план понятным.", uz: "Eng yaxshi yozuv — jadvalingizga mos keladigani. Bo'sh vaqtlarni tekshiring va bemalol yetib boradigan vaqtni tanlang. Onlayn yozilish ortiqcha xabarlashuvni kamaytiradi va rejani aniq qiladi." },
        ],
      },
    ],
    takeaways: [
      { en: "Choose the service first, then compare barbers.", ru: "Сначала выберите услугу, потом сравнивайте барберов.", uz: "Avval xizmatni tanlang, keyin sartaroshlarni solishtiring." },
      { en: "Location and schedule matter as much as style.", ru: "Локация и расписание важны так же, как и стиль.", uz: "Joylashuv va jadval ham uslub kabi muhim." },
      { en: "Book online to keep the visit simple and clear.", ru: "Записывайтесь онлайн, чтобы визит был простым и понятным.", uz: "Tashrif oddiy va aniq bo'lishi uchun onlayn yoziling." },
    ],
  },
  {
    slug: "how-to-book-barber-online-in-tashkent",
    published: "2026-12-06",
    title: {
      en: "How to book a barber online in Tashkent",
      ru: "Как записаться к барберу онлайн в Ташкенте",
      uz: "Toshkentda sartaroshga onlayn qanday yozilish mumkin",
    },
    description: {
      en: "Learn how to book a barber online in Tashkent with icone. Find a barber, choose a service and time, and confirm your visit in a few steps.",
      ru: "Как записаться к барберу онлайн в Ташкенте через icone: найти барбера, выбрать услугу и время, подтвердить визит.",
      uz: "icone orqali Toshkentda sartaroshga onlayn yozilish: sartarosh topish, xizmat va vaqt tanlash, tashrifni tasdiqlash.",
    },
    intro: {
      en: "Online booking makes a barber visit easier to plan. Instead of waiting for replies, you can choose a service, see available options, and confirm a time that works for you.",
      ru: "Онлайн-запись упрощает планирование визита к барберу. Вместо ожидания ответов можно выбрать услугу, посмотреть варианты и подтвердить удобное время.",
      uz: "Onlayn yozilish sartaroshga tashrifni rejalashtirishni osonlashtiradi. Javob kutish o'rniga xizmatni tanlab, variantlarni ko'rib, o'zingizga qulay vaqtni tasdiqlashingiz mumkin.",
    },
    sections: [
      {
        heading: { en: "1. Open the booking page", ru: "1. Откройте страницу записи", uz: "1. Yozilish sahifasini oching" },
        paragraphs: [
          { en: "Start on the icone booking page. You can search by service or barber and see available options in Tashkent.", ru: "Начните со страницы записи icone. Можно искать по услуге или барберу и смотреть доступные варианты в Ташкенте.", uz: "icone yozilish sahifasidan boshlang. Xizmat yoki sartarosh bo'yicha qidirib, Toshkentdagi mavjud variantlarni ko'rishingiz mumkin." },
          { en: "If you already know what you need, the service pages can help you choose the right category before booking.", ru: "Если вы уже знаете, что нужно, страницы услуг помогут выбрать подходящую категорию до записи.", uz: "Nima kerakligini bilsangiz, xizmat sahifalari yozilishdan oldin to'g'ri yo'nalishni tanlashga yordam beradi." },
        ],
      },
      {
        heading: { en: "2. Choose a barber and service", ru: "2. Выберите барбера и услугу", uz: "2. Sartarosh va xizmatni tanlang" },
        paragraphs: [
          { en: "Open a barber profile to check services and details. Pick the service that matches your visit, such as a haircut, beard trim, or combo.", ru: "Откройте профиль барбера, чтобы проверить услуги и детали. Выберите услугу под ваш визит: стрижка, борода или комбо.", uz: "Xizmatlar va tafsilotlarni ko'rish uchun sartarosh profilini oching. Tashrifingizga mos xizmatni tanlang: soch olish, soqol yoki combo." },
        ],
      },
      {
        heading: { en: "3. Pick an available time", ru: "3. Выберите свободное время", uz: "3. Bo'sh vaqtni tanlang" },
        paragraphs: [
          { en: "Select a time that fits your schedule. Seeing available slots before confirming helps you plan the day and avoid waiting.", ru: "Выберите время, которое подходит под ваш график. Свободные слоты до подтверждения помогают спланировать день и не ждать.", uz: "Jadvalingizga mos vaqtni tanlang. Tasdiqlashdan oldin bo'sh vaqtlarni ko'rish kunni rejalashga va kutib qolmaslikka yordam beradi." },
        ],
      },
      {
        heading: { en: "4. Confirm and track your visit", ru: "4. Подтвердите и отслеживайте визит", uz: "4. Tasdiqlang va tashrifni kuzating" },
        paragraphs: [
          { en: "After confirming, your visit appears in My visits. If you need help, the Help center and Support page are available.", ru: "После подтверждения визит появится в разделе «Мои визиты». Если нужна помощь, доступны Центр помощи и страница поддержки.", uz: "Tasdiqlangandan so'ng tashrif “Mening tashriflarim”da ko'rinadi. Yordam kerak bo'lsa, Yordam markazi va Support sahifasi mavjud." },
        ],
      },
    ],
    takeaways: [
      { en: "Use the booking page to find real options quickly.", ru: "Используйте страницу записи, чтобы быстро найти реальные варианты.", uz: "Real variantlarni tez topish uchun yozilish sahifasidan foydalaning." },
      { en: "Check the service and time before confirming.", ru: "Перед подтверждением проверьте услугу и время.", uz: "Tasdiqlashdan oldin xizmat va vaqtni tekshiring." },
      { en: "Track your visit in My visits after booking.", ru: "После записи отслеживайте визит в «Мои визиты».", uz: "Yozilgandan keyin tashrifni “Mening tashriflarim”da kuzating." },
    ],
  },
  {
    slug: "barber-visit-tips-tashkent",
    published: "2026-12-06",
    title: {
      en: "What to know before your barber visit in Tashkent",
      ru: "Что учесть перед визитом к барберу в Ташкенте",
      uz: "Toshkentda sartaroshga borishdan oldin nimalarni bilish kerak",
    },
    description: {
      en: "Simple tips before your barber visit in Tashkent: choose the right service, arrive prepared, and make booking smoother.",
      ru: "Простые советы перед визитом к барберу в Ташкенте: выберите услугу, подготовьтесь и сделайте запись проще.",
      uz: "Toshkentda sartaroshga borishdan oldin oddiy maslahatlar: xizmatni to'g'ri tanlang, tayyor bo'ling va yozilishni osonlashtiring.",
    },
    intro: {
      en: "A good barber visit starts before you sit in the chair. A little preparation helps you get the result you want and makes the appointment smoother for both you and the barber.",
      ru: "Хороший визит к барберу начинается до того, как вы сели в кресло. Небольшая подготовка помогает получить нужный результат и делает визит комфортнее для вас и барбера.",
      uz: "Yaxshi sartarosh tashrifi kresloga o'tirishdan oldin boshlanadi. Ozgina tayyorgarlik siz xohlagan natijani olishga va tashrifni siz uchun ham, sartarosh uchun ham qulay qilishga yordam beradi.",
    },
    sections: [
      {
        heading: { en: "Know the result you want", ru: "Понимайте, какой результат нужен", uz: "Qanday natija xohlayotganingizni biling" },
        paragraphs: [
          { en: "Think about the style or length you want before the appointment. If you have a reference photo, it can help explain your expectation clearly.", ru: "До визита подумайте о стиле или длине. Если есть фото-пример, его проще показать, чем долго объяснять словами.", uz: "Tashrifdan oldin qanday uslub yoki uzunlik xohlayotganingizni o'ylab qo'ying. Namuna rasm bo'lsa, kutganingizni tushuntirish osonroq bo'ladi." },
        ],
      },
      {
        heading: { en: "Choose the right service", ru: "Выберите правильную услугу", uz: "To'g'ri xizmatni tanlang" },
        paragraphs: [
          { en: "Pick the service that matches your plan: haircut, beard trim, combo, kids haircut, or styling. This helps the barber plan time correctly and avoids confusion at the start of the visit.", ru: "Выберите услугу под ваш план: стрижка, борода, комбо, детская стрижка или укладка. Так барбер правильно рассчитает время и не будет путаницы в начале визита.", uz: "Rejangizga mos xizmatni tanlang: soch olish, soqol, combo, bolalar soch turmagi yoki styling. Bu sartaroshga vaqtni to'g'ri rejalashga yordam beradi va tashrif boshida chalkashlik bo'lmaydi." },
        ],
      },
      {
        heading: { en: "Arrive on time", ru: "Приходите вовремя", uz: "O'z vaqtida boring" },
        paragraphs: [
          { en: "Arriving on time keeps your appointment smooth and respects the barber's schedule. If you booked online, double-check the selected time before leaving.", ru: "Приход вовремя делает визит спокойным и уважает расписание барбера. Если записались онлайн, перед выходом перепроверьте выбранное время.", uz: "O'z vaqtida kelish tashrifni muammosiz qiladi va sartarosh jadvaliga hurmat bo'ladi. Onlayn yozilgan bo'lsangiz, chiqishdan oldin tanlangan vaqtni tekshirib qo'ying." },
        ],
      },
      {
        heading: { en: "Use online booking for less stress", ru: "Используйте онлайн-запись, чтобы было спокойнее", uz: "Kamroq stress uchun onlayn yozilishdan foydalaning" },
        paragraphs: [
          { en: "Booking through icone helps you choose a barber and time in advance. That means fewer last-minute messages and a clearer plan for your day in Tashkent.", ru: "Запись через icone помогает заранее выбрать барбера и время. Это меньше сообщений в последний момент и более понятный план на день в Ташкенте.", uz: "icone orqali yozilish sartarosh va vaqtni oldindan tanlashga yordam beradi. Bu Toshkentdagi kuningiz uchun kamroq shoshilinch xabarlar va aniqroq reja demakdir." },
        ],
      },
    ],
    takeaways: [
      { en: "A clear goal makes the haircut result better.", ru: "Чёткое понимание цели даёт лучший результат.", uz: "Aniq maqsad yaxshi natija beradi." },
      { en: "Choose the correct service when booking.", ru: "При записи выбирайте правильную услугу.", uz: "Yozilganda to'g'ri xizmatni tanlang." },
      { en: "Being on time makes the visit easier for everyone.", ru: "Пунктуальность упрощает визит для всех.", uz: "O'z vaqtida kelish hamma uchun tashrifni osonlashtiradi." },
    ],
  },
  {
    slug: "tashkentda-sartarosh-narxlari",
    published: "2026-12-06",
    title: {
      en: "Barber prices in Tashkent: what to check before booking",
      ru: "Цены барберов в Ташкенте: что проверить перед записью",
      uz: "Toshkentda sartarosh narxlari: yozilishdan oldin nima tekshirish kerak",
    },
    description: {
      en: "A practical guide to barber prices in Tashkent. Learn what affects price, compare services, avoid hidden fees, and book clearly online.",
      ru: "Практическое руководство по ценам барберов в Ташкенте: что влияет на цену, как сравнивать услуги, избегать скрытых платежей и записываться онлайн.",
      uz: "Toshkentda sartarosh narxlari bo'yicha amaliy qo'llanma: narxga nima ta'sir qiladi, xizmatlarni solishtirish, yashirin to'lovlardan qochish va onlayn yozilish.",
    },
    intro: {
      en: "Barber prices vary by service, barber, and location. In Tashkent, a haircut, beard trim, or styling can have different prices. A clear profile and transparent pricing make booking simpler.",
      ru: "Цены барберов зависят от услуги, мастера и района. В Ташкенте стрижка, оформление бороды или стайлинг могут стоить по-разному. Понятный профиль и прозрачная цена упрощают запись.",
      uz: "Sartarosh narxlari xizmat, sartarosh va joylashuvga qarab farq qiladi. Toshkentda soch olish, soqol olish yoki styling turli narxlarda bo'lishi mumkin. Aniq profil va shaffof narx yozilishni osonlashtiradi.",
    },
    sections: [
      {
        heading: { en: "What affects the price", ru: "Что влияет на цену", uz: "Narxga nima ta'sir qiladi" },
        paragraphs: [
          { en: "Price depends on the service (haircut, beard trim, kids, styling), the barber's experience, and the barber's Tashkent district. The listed price on icone is what you pay; there are no hidden booking fees.", ru: "Цена зависит от услуги (стрижка, борода, детская, стайлинг), опыта мастера и района Ташкента. Указанная цена на icone — то, что вы платите; скрытых комиссий за запись нет.", uz: "Narx xizmatga (soch olish, soqol, bolalar, styling), sartarosh tajribasiga va Toshkent tumaniga bog'liq. icone'da ko'rsatilgan narx siz to'laydigan narx; yozilishda yashirin to'lovlar yo'q." },
        ],
      },
      {
        heading: { en: "Compare on icone", ru: "Сравнивайте на icone", uz: "icone'da solishtiring" },
        paragraphs: [
          { en: "On icone you can browse barbers, see services and prices, check schedule and location, then book a clear time. Public service pages and barber profiles help you compare before you commit.", ru: "На icone можно посмотреть барберов, увидеть услуги и цены, проверить расписание и район, затем записаться на понятное время. Публичные страницы услуг и профили помогают сравнить перед записью.", uz: "icone'da sartaroshlarni ko'rib, xizmatlar va narxlarni ko'rib, jadval va joylashuvni tekshirib, keyin aniq vaqtga yozilishingiz mumkin. Ommaviy xizmat sahifalari va profillar yozilishdan oldin solishtirishga yordam beradi." },
        ],
      },
    ],
    takeaways: [
      { en: "Check the service, price, schedule, and location before booking.", ru: "Проверьте услугу, цену, расписание и район перед записью.", uz: "Yozilishdan oldin xizmat, narx, jadval va joylashuvni tekshiring." },
      { en: "icone shows clear pricing; no hidden booking fees.", ru: "icone показывает понятную цену; нет скрытых комиссий.", uz: "icone aniq narxni ko'rsatadi; yashirin yozilish to'lovlari yo'q." },
      { en: "Book a clear time online to keep the visit simple.", ru: "Записывайтесь на понятное время онлайн, чтобы визит был простым.", uz: "Tashrif oddiy bo'lishi uchun onlayn aniq vaqtga yoziling." },
    ],
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function blogText(value: Localized, locale: BlogLocale): string {
  return value[locale] || value.uz;
}
