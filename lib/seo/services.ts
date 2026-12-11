export type PublicService = {
  slug: string;
  category: string;
  /** Uzbek Latin display name. */
  name: string;
  /** Unique SEO title (no duplicate brand suffix). */
  title: string;
  /** ~140-160 char meta description. */
  description: string;
  intro: string;
  details: [string, string, string];
  /** Real public image (no fabricated assets). */
  image: string;
  /** Descriptive SEO alt text. */
  imageAlt: string;
};

/** Barbering + men's grooming only. No generic beauty-salon services. */
export const PUBLIC_SERVICES: PublicService[] = [
  {
    slug: "erkaklar-soch-turmagi",
    category: "Hair",
    name: "Erkaklar soch turmagi",
    title: "Erkaklar soch turmagi | ICONE",
    description:
      "ICONE barbershop'da erkaklar soch turmagi, fade, soqol olish va soch-soqol kompleksi. Uslubingizni tanlang va online yoziling.",
    intro:
      "Klassik, zamonaviy va shaxsiy erkak soch turmagi. Sartarosh bilan konsultatsiya, aniq ko'rinish va qulay onlayn yozilish.",
    details: [
      "Yuz shakli, soch turi va qulay uslubingizga mos turmakni tanlang.",
      "Sartarosh sochingizni qirish, shakllantirish va tarozi bilan yakunlashni ko'rsatadi.",
      "Bo'sh vaqtni tekshirib, onlayn yoziling.",
    ],
    image: "/services/erkaklar-soch-turmagi.jpg",
    imageAlt:
      "Erkaklar soch turmagi — Toshkentda sartaroshda klassik va zamonaviy erkak soch turmagi",
  },
  {
    slug: "fade-soch-turmagi",
    category: "Hair",
    name: "Fade soch turmagi",
    title: "Fade soch turmagi nima? Low, mid, high va skin fade | ICONE",
    description:
      "Fade soch turmagi turlari: low fade, mid fade, high fade va skin fade. Toshkentda sartaroshni tanlang va online yoziling.",
    intro:
      "Fade — soch boshi va yonlarni bosqichma-bosqich qisqartirish usuli. Low, mid, high va skin fade farqlarini sartarosh bilan muhokama qiling.",
    details: [
      "Low fade — yon pastda yumshoq o'tish.",
      "Mid/high fade — yon yuqorida qisqartirish.",
      "Skin fade — terigacha qirish; sartarosh bilan aniqlang.",
    ],
    image: "/services/fade-soch-turmagi.jpg",
    imageAlt: "Fade soch turmagi — low fade, mid fade, high fade va skin fade misoli",
  },
  {
    slug: "soqol-parvarishi",
    category: "Beard",
    name: "Soqol olish va shakllantirish",
    title: "Soqol olish va shakllantirish | ICONE",
    description:
      "Soqol olish, qirish, shakllantirish va parvarish. Toshkentda sartaroshni tanlang va online yoziling.",
    intro:
      "Toza, tartibli soqol. Soqol qirib olish, qirish, shakllantirish va yuz shakliga mos uslub tanlash.",
    details: [
      "Soqol chizig'i va shaklini sartarosh bilan aniqlang.",
      "Tozalash, qirish va shakllantirish bilan tartibli ko'rinish.",
      "Yuz shakliga mos soqol uslubini tanlang.",
    ],
    image: "/services/soqol-olish.jpg",
    imageAlt: "Soqol olish va shakllantirish — sartaroshda soqol olish, qirish va parvarish",
  },
  {
    slug: "soch-soqol-kompleksi",
    category: "Combo",
    name: "Soch va soqol kompleksi",
    title: "Soch va soqol kompleksi | ICONE",
    description:
      "Erkaklar soch turmagi va soqol olish kompleksi. Bir vaqtda tartibli ko'rinish. Online yoziling.",
    intro: "Soch turmagi + soqol olish kompleksi. Bitta tashrifda tartibli, toza ko'rinish.",
    details: [
      "Soch va soqolni bir xil uslubda shakllantirish.",
      "Soch turmagi + soqol qirib olish/shakllantirish.",
      "Bitta yozuvda kompleksni tanlang.",
    ],
    image: "/services/soch-soqol-kompleksi.jpg",
    imageAlt: "Soch va soqol kompleksi — erkak soch turmagi va soqol olish kompleksi",
  },
  {
    slug: "klassik-soch-turmagi",
    category: "Hair",
    name: "Klassik soch turmagi",
    title: "Klassik soch turmagi | ICONE",
    description:
      "Klassik makaz, biznes va an'anaviy erkaklar soch turmagi. Toshkentda sartaroshni tanlang va online yoziling.",
    intro:
      "Makaz bilan klassik turmak, biznes va an'anaviy ko'rinish. Sartarosh bilan shakllantirish.",
    details: [
      "Makaz bilan klassik turmak.",
      "Biznes va an'anaviy erkaklar uslubi.",
      "Shakllantirish va tarozi bilan yakunlash.",
    ],
    image: "/services/klassik-soch-turmagi.jpg",
    imageAlt: "Klassik soch turmagi — makaz bilan klassik erkaklar turmagi",
  },
  {
    slug: "soch-turmaklash",
    category: "Styling",
    name: "Soch turmaklash",
    title: "Soch turmaklash | ICONE",
    description:
      "Erkaklar uchun soch turmaklash, styling va yakuniy namlantirish. Online yoziling.",
    intro:
      "Sochni shakllantirish, styling va yakuniy yakunlash. Sartarosh uslubingizni ko'rsatadi.",
    details: [
      "Sochni shakllantirish va tarozi.",
      "Styling va yakuniy namlantirish.",
      "Qulay ko'rinish uchun mahsulot.",
    ],
    image: "/services/soch-turmaklash.jpg",
    imageAlt: "Soch turmaklash — erkaklar uchun styling, tarozi va yakuniy namlantirish",
  },
  {
    slug: "boshni-qirib-olish",
    category: "Hair",
    name: "Boshni qirib olish",
    title: "Boshni qirib olish | ICONE",
    description: "To'liq boshni qirib olish. Mavjud bo'lsa, online yoziling.",
    intro: "To'liq boshni qirib olish xizmati. Sartaroshda mavjudligini tekshirib, yoziling.",
    details: [
      "To'liq boshni qirib olish.",
      "Sartaroshda mavjudligini tekshiring.",
      "Toza natija uchun online yoziling.",
    ],
    image: "/services/boshni-qirib-olish.jpg",
    imageAlt: "Boshni qirib olish — to'liq boshni qirib olish xizmati",
  },
];

export function getPublicService(slug: string): PublicService | undefined {
  return PUBLIC_SERVICES.find((service) => service.slug === slug);
}
