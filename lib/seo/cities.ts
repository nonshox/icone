export type CitySeo = {
  slug: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  /** H1/title focus */
  h1Uz: string;
  metaTitleUz: string;
  metaDescriptionUz: string;
  introUz: string;
  bulletsUz: string[];
  /** Optional: link to /book with structured filter when known */
  placeId?: string;
  regionId?: string;
};

export const CITY_SEOS: CitySeo[] = [
  {
    slug: "toshkent",
    nameUz: "Toshkent",
    nameRu: "Ташкент",
    nameEn: "Tashkent",
    h1Uz: "Toshkentda sartaroshga yozilish va bron qilish",
    metaTitleUz: "Toshkentda sartarosh bron qilish | icone — onlayn yozilish",
    metaDescriptionUz:
      "Toshkentda sartaroshlarni toping, xizmatlarni solishtiring va icone orqali onlayn yoziling. Telegram bilan oson kirish, uch tilda (o‘zbek, rus, ingliz).",
    introUz:
      "icone — O‘zbekistonda yaratilgan mahalliy platforma. Toshkentda sartarosh tanlang, bo‘sh vaqtni ko‘ring va qulay tarzda yoziling. Kirish Telegram orqali tez va oddiy.",
    bulletsUz: [
      "Toshkent bo‘yicha sartarosh profillari va xizmatlar",
      "Onlayn yozilish va bo‘sh vaqtlarni ko‘rish",
      "Telegram orqali oson kirish, uch til: o‘zbek, rus, ingliz",
    ],
  },
  {
    slug: "samarqand",
    nameUz: "Samarqand",
    nameRu: "Самарканд",
    nameEn: "Samarkand",
    h1Uz: "Samarqandda sartaroshga yozilish",
    metaTitleUz: "Samarqandda sartaroshga yozilish | icone — onlayn navbat",
    metaDescriptionUz:
      "Samarqandda ishonchli sartaroshlarni toping va icone’da onlayn yoziling. Xizmat va vaqtni tanlang, Telegram orqali oson kirish.",
    introUz:
      "Samarqandda sartarosh qidiryapsizmi? icone orqali sartaroshlarni solishtiring, xizmatlarni ko‘ring va o‘zingizga qulay vaqtda yoziling. Platforma o‘zbek, rus va ingliz tillarida ishlaydi.",
    bulletsUz: [
      "Samarqand sartaroshlarini bir joyda ko‘rish",
      "Xizmat narxi va davomiyligini solishtirish",
      "Onlayn yozilish, Telegram orqali tez kirish",
    ],
  },
  {
    slug: "buxoro",
    nameUz: "Buxoro",
    nameRu: "Бухара",
    nameEn: "Bukhara",
    h1Uz: "Buxoroda sartarosh xizmati va onlayn yozilish",
    metaTitleUz: "Buxoroda sartaroshga yozilish | icone — onlayn band qilish",
    metaDescriptionUz:
      "Buxoroda sartaroshni toping va icone orqali onlayn yoziling. Bo‘sh vaqtlarni ko‘ring, Telegram bilan oson kirish, uch tilda interfeys.",
    introUz:
      "Buxoroda zamonaviy sartarosh xizmatlari uchun icone’dan foydalaning. Sartarosh profillari, xizmatlar va jadvalni ko‘rib, qulay vaqtda yoziling.",
    bulletsUz: [
      "Buxoro sartaroshlarining profillari va xizmatlari",
      "Onlayn yozilish (band qilish) jarayoni oddiy",
      "Telegram orqali kirish, o‘zbek/rus/ingliz tillari",
    ],
  },
  {
    slug: "andijon",
    nameUz: "Andijon",
    nameRu: "Андижан",
    nameEn: "Andijan",
    h1Uz: "Andijonda sartaroshga yozilish",
    metaTitleUz: "Andijonda sartaroshga yozilish | icone — onlayn bron",
    metaDescriptionUz:
      "Andijonda sartaroshlarni tanlang va icone’da onlayn yoziling. Xizmatlar, vaqtlar va profil ma’lumotlarini ko‘ring, Telegram orqali kirish.",
    introUz:
      "Andijonda sartarosh topish va yozilish endi oson. icone orqali sartaroshlarni solishtiring, kerakli xizmatni tanlang va o‘z vaqtida yoziling.",
    bulletsUz: [
      "Andijon hududidagi sartarosh variantlari",
      "Xizmat va narxlarni oldindan ko‘rish",
      "Telegram bilan tez kirish, uch tilli platforma",
    ],
  },
  {
    slug: "fargona",
    nameUz: "Farg‘ona",
    nameRu: "Фергана",
    nameEn: "Fergana",
    h1Uz: "Farg‘onada sartaroshga onlayn yozilish",
    metaTitleUz: "Farg‘onada sartaroshga yozilish | icone",
    metaDescriptionUz:
      "Farg‘onada sartarosh xizmatlarini toping va icone orqali onlayn yoziling. Bo‘sh vaqt, xizmatlar va Telegram orqali oson kirish.",
    introUz:
      "Farg‘ona vodiysida sartaroshga yozilish uchun icone qulay yechim. Profil, xizmat va jadvalni ko‘rib, navbatingizni oldindan band qiling.",
    bulletsUz: [
      "Farg‘ona sartaroshlarini solishtirish",
      "Navbatni onlayn band qilish imkoniyati",
      "Oson kirish: Telegram, uch tilda ishlaydi",
    ],
  },
  {
    slug: "namangan",
    nameUz: "Namangan",
    nameRu: "Наманган",
    nameEn: "Namangan",
    h1Uz: "Namanganda sartaroshga yozilish va navbat olish",
    metaTitleUz: "Namanganda sartaroshga yozilish | icone — onlayn",
    metaDescriptionUz:
      "Namanganda sartarosh toping, xizmatlarni ko‘ring va icone’da onlayn yoziling. Telegram orqali kirish, o‘zbek, rus va ingliz tillari.",
    introUz:
      "Namanganda sartarosh xizmati uchun yozilish jarayonini soddalashtiring. icone’da sartaroshlarni ko‘ring, vaqt tanlang va yoziling.",
    bulletsUz: [
      "Namangan sartarosh profillari",
      "Onlayn yozilish va vaqt tanlash",
      "Telegram integratsiyasi, uch tilli interfeys",
    ],
  },
  {
    slug: "nukus",
    nameUz: "Nukus",
    nameRu: "Нукус",
    nameEn: "Nukus",
    h1Uz: "Nukusda sartaroshga yozilish",
    metaTitleUz: "Nukusda sartaroshga yozilish | icone — onlayn bron qilish",
    metaDescriptionUz:
      "Nukusda sartaroshlarni toping va icone orqali onlayn yoziling. Xizmatlar, bo‘sh vaqtlar va Telegram orqali oson kirish.",
    introUz:
      "Nukusda sartarosh qidirayotgan bo‘lsangiz, icone’da profillarni ko‘rib, xizmat va vaqtni tanlab yoziling. Platforma uch tilda mavjud.",
    bulletsUz: [
      "Nukus sartaroshlarini bir platformada ko‘rish",
      "Onlayn yozilish va bron qilish oson",
      "Telegram orqali kirish, mahalliy xizmatga fokus",
    ],
  },
  {
    slug: "qarshi",
    nameUz: "Qarshi",
    nameRu: "Карши",
    nameEn: "Qarshi",
    h1Uz: "Qarshida sartaroshga onlayn yozilish",
    metaTitleUz: "Qarshida sartaroshga yozilish | icone",
    metaDescriptionUz:
      "Qarshida sartarosh xizmatlarini toping va icone’da onlayn yoziling. Vaqtni tanlang, Telegram bilan tez kirish.",
    introUz:
      "Qarshida sartaroshga yozilish uchun icone’dan foydalaning. Sartaroshlar, xizmatlar va bo‘sh vaqtlarni ko‘rib, qulay vaqtda joy band qiling.",
    bulletsUz: [
      "Qarshi sartaroshlarining ma’lumotlari",
      "Onlayn joy band qilish va yozilish",
      "Telegram orqali oson autentifikatsiya",
    ],
  },
  {
    slug: "jizzax",
    nameUz: "Jizzax",
    nameRu: "Джизак",
    nameEn: "Jizzakh",
    h1Uz: "Jizzaxda sartaroshga yozilish",
    metaTitleUz: "Jizzaxda sartaroshga yozilish | icone — onlayn navbat",
    metaDescriptionUz:
      "Jizzaxda sartaroshlarni toping va icone orqali onlayn yoziling. Xizmatlarni solishtiring, vaqt tanlang, Telegram kirish.",
    introUz:
      "Jizzaxda sartarosh xizmati uchun onlayn yozilish imkoni. icone’da profillarni ko‘ring, xizmatni tanlang va o‘z vaqtida yoziling.",
    bulletsUz: [
      "Jizzaxdagi sartarosh variantlari",
      "Navbatga onlayn yozilish",
      "Uch tilda interfeys, Telegram orqali kirish",
    ],
  },
  {
    slug: "navoiy",
    nameUz: "Navoiy",
    nameRu: "Навои",
    nameEn: "Navoi",
    h1Uz: "Navoiyda sartaroshga yozilish",
    metaTitleUz: "Navoiyda sartaroshga yozilish | icone — onlayn bron",
    metaDescriptionUz:
      "Navoiyda sartaroshni tanlang va icone’da onlayn yoziling. Bo‘sh vaqtlarni ko‘ring, Telegram bilan oson kirish.",
    introUz:
      "Navoiyda sartaroshga yozilish jarayonini osonlashtiring. icone orqali sartarosh profillari va xizmatlarini ko‘rib, qulay vaqtda bron qiling.",
    bulletsUz: [
      "Navoiy sartaroshlarini solishtirish",
      "Onlayn bron va yozilish",
      "Telegram orqali tez kirish",
    ],
  },
  {
    slug: "urganch",
    nameUz: "Urganch",
    nameRu: "Ургенч",
    nameEn: "Urgench",
    h1Uz: "Urganchda sartaroshga yozilish",
    metaTitleUz: "Urganchda sartaroshga yozilish | icone — onlayn",
    metaDescriptionUz:
      "Urganchda sartarosh xizmatlarini toping va icone orqali onlayn yoziling. Xizmat, vaqt va profilni ko‘ring, Telegram kirish.",
    introUz:
      "Urganchda sartarosh qidiryapsizmi? icone’da sartaroshlarni ko‘rib, kerakli xizmatni tanlang va onlayn yoziling. Uch tilda ishlaydi.",
    bulletsUz: [
      "Urganch sartarosh profillari",
      "Onlayn yozilish va vaqt tanlash",
      "Telegram orqali oson autentifikatsiya",
    ],
  },
  {
    slug: "guliston",
    nameUz: "Guliston",
    nameRu: "Гулистан",
    nameEn: "Gulistan",
    h1Uz: "Gulistonda sartaroshga yozilish",
    metaTitleUz: "Gulistonda sartaroshga yozilish | icone — onlayn band qilish",
    metaDescriptionUz:
      "Gulistonda sartaroshni toping va icone’da onlayn yoziling. Bo‘sh vaqtlarni ko‘ring, xizmatlarni solishtiring, Telegram kirish.",
    introUz:
      "Gulistonda sartaroshga yozilish uchun icone’dan foydalaning. Sartaroshlarni tanlang, xizmat va vaqtni ko‘rib, qulay vaqtda band qiling.",
    bulletsUz: [
      "Guliston sartarosh variantlari",
      "Onlayn band qilish va yozilish",
      "Uch til, Telegram orqali tez kirish",
    ],
  },
];

export function getCitySeo(slug: string): CitySeo | undefined {
  return CITY_SEOS.find((c) => c.slug === slug);
}

/** Canonical path of a city landing page. */
export function cityPath(city: CitySeo): string {
  return `/cities/${city.slug}`;
}

/**
 * Fold a place name for comparison: case, apostrophe variants and spacing.
 * The discovery module has the full Cyrillic transliteration, but it is
 * server-only and this helper also runs in the sitemap and tests.
 */
function foldPlace(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ʻʼ’‘`´'"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when a stored place name refers to this city (any supported spelling). */
export function matchesCity(city: CitySeo, place: string): boolean {
  const haystack = foldPlace(place);
  if (!haystack) return false;
  return [city.nameUz, city.nameRu, city.nameEn].some((name) => {
    const needle = foldPlace(name);
    return needle.length > 2 && (haystack.includes(needle) || needle.includes(haystack));
  });
}

/**
 * Real professionals whose stored city/region matches this city.
 *
 * This is the only signal that makes a location page indexable: an empty city
 * page is editorial content, not a local landing page.
 */
export function barbersInCity<T extends { city: string; region: string }>(
  city: CitySeo,
  barbers: T[],
): T[] {
  return barbers.filter(
    (barber) => matchesCity(city, barber.city) || matchesCity(city, barber.region),
  );
}
