const regions = [
  { id: "region_karakalpakstan", name: "Qoraqalpogʻiston Respublikasi", ru: "Республика Каракалпакстан", en: "Republic of Karakalpakstan", lat: 42.453, lng: 59.61 },
  { id: "region_andijan", name: "Andijon viloyati", ru: "Андижанская область", en: "Andijan Region", lat: 40.65, lng: 72.34 },
  { id: "region_bukhara", name: "Buxoro viloyati", ru: "Бухарская область", en: "Bukhara Region", lat: 39.775, lng: 64.42 },
  { id: "region_jizzakh", name: "Jizzax viloyati", ru: "Джизакская область", en: "Jizzakh Region", lat: 40.116, lng: 67.842 },
  { id: "region_qashqadaryo", name: "Qashqadaryo viloyati", ru: "Кашкадарьинская область", en: "Qashqadaryo Region", lat: 38.86, lng: 65.799 },
  { id: "region_navoiy", name: "Navoiy viloyati", ru: "Навоийская область", en: "Navoiy Region", lat: 40.084, lng: 65.379 },
  { id: "region_namangan", name: "Namangan viloyati", ru: "Наманганская область", en: "Namangan Region", lat: 40.998, lng: 71.672 },
  { id: "region_samarqand", name: "Samarqand viloyati", ru: "Самаркандская область", en: "Samarkand Region", lat: 39.627, lng: 66.975 },
  { id: "region_surxondaryo", name: "Surxondaryo viloyati", ru: "Сурхандарьинская область", en: "Surxondaryo Region", lat: 37.224, lng: 67.278 },
  { id: "region_sirdaryo", name: "Sirdaryo viloyati", ru: "Сырдарьинская область", en: "Sirdaryo Region", lat: 40.488, lng: 68.785 },
  { id: "region_tashkent", name: "Toshkent viloyati", ru: "Ташкентская область", en: "Tashkent Region", lat: 41.035, lng: 69.362 },
  { id: "region_fergana", name: "Fargʻona viloyati", ru: "Ферганская область", en: "Fergana Region", lat: 40.386, lng: 71.786 },
  { id: "region_xorazm", name: "Xorazm viloyati", ru: "Хорезмская область", en: "Khorezm Region", lat: 41.55, lng: 60.633 },
  { id: "region_tashkent_city", name: "Toshkent shahri", ru: "Ташкент", en: "Tashkent City", lat: 41.311, lng: 69.24 },
];

const cities = [
  { id: "toshkent", name: "Toshkent", ru: "Ташкент", en: "Tashkent", lat: 41.311, lng: 69.24, parent: "region_tashkent_city" },
  { id: "samarqand", name: "Samarqand", ru: "Самарканд", en: "Samarkand", lat: 39.627, lng: 66.975, parent: "region_samarqand" },
  { id: "buxoro", name: "Buxoro", ru: "Бухара", en: "Bukhara", lat: 39.775, lng: 64.42, parent: "region_bukhara" },
  { id: "namangan", name: "Namangan", ru: "Наманган", en: "Namangan", lat: 40.998, lng: 71.672, parent: "region_namangan" },
  { id: "andijon", name: "Andijon", ru: "Андижан", en: "Andijan", lat: 40.65, lng: 72.34, parent: "region_andijan" },
  { id: "navoiy", name: "Navoiy", ru: "Навои", en: "Navoi", lat: 40.084, lng: 65.379, parent: "region_navoiy" },
  { id: "fargona", name: "Fargona", ru: "Фергана", en: "Fergana", lat: 40.386, lng: 71.786, parent: "region_fergana" },
  { id: "namozgoh", name: "Namozgoh", ru: "Намозгох", en: "Namozgoh", lat: 39.65, lng: 64.42, parent: "region_bukhara" },
  { id: "qarshi", name: "Qarshi", ru: "Карши", en: "Karshi", lat: 38.86, lng: 65.799, parent: "region_qashqadaryo" },
  { id: "nukus", name: "Nukus", ru: "Нукус", en: "Nukus", lat: 42.453, lng: 59.61, parent: "region_karakalpakstan" },
  { id: "xiva", name: "Xiva", ru: "Хива", en: "Khiva", lat: 41.378, lng: 60.364, parent: "region_xorazm" },
  { id: "qoqon", name: "Qoqon", ru: "Коканд", en: "Kokand", lat: 40.533, lng: 71.02, parent: "region_fergana" },
  { id: "guliston", name: "Guliston", ru: "Гулистан", en: "Gulistan", lat: 40.488, lng: 68.785, parent: "region_sirdaryo" },
  { id: "termiz", name: "Termiz", ru: "Термез", en: "Termez", lat: 37.224, lng: 67.278, parent: "region_surxondaryo" },
  { id: "jizzax", name: "Jizzax", ru: "Джизак", en: "Jizzakh", lat: 40.116, lng: 67.842, parent: "region_jizzakh" },
  { id: "chirchiq", name: "Chirchiq", ru: "Chirchiq", en: "Chirchiq", lat: 41.468, lng: 69.582, parent: "region_tashkent" },
  { id: "angren", name: "Angren", ru: "Angren", en: "Angren", lat: 41.016, lng: 70.143, parent: "region_tashkent" },
  { id: "olmaliq", name: "Olmaliq", ru: "Olmaliq", en: "Olmaliq", lat: 40.844, lng: 69.598, parent: "region_tashkent" },
  { id: "bekobod_city", name: "Bekobod", ru: "Bekobod", en: "Bekobod", lat: 40.22, lng: 69.269, parent: "region_tashkent" },
  { id: "ohangaron_city", name: "Ohangaron", ru: "Ohangaron", en: "Ohangaron", lat: 40.906, lng: 69.638, parent: "region_tashkent" },
  { id: "yangiyol_city", name: "Yangiyo'l", ru: "Yangiyo'l", en: "Yangiyol", lat: 41.113, lng: 69.047, parent: "region_tashkent" },
  { id: "nurafshon", name: "Nurafshon", ru: "Nurafshon", en: "Nurafshon", lat: 41.042, lng: 69.357, parent: "region_tashkent" },
];

const districtNames = {
  region_karakalpakstan: [
    "Amudaryo", "Beruniy", "Boʻzatov", "Qanlikoʻl", "Qoraoʻzak", "Kegeyli",
    "Qoʻngʻirot", "Moʻynoq", "Nukus", "Taxiatosh", "Taxtakoʻpir", "Toʻrtkoʻl",
    "Xoʻjayli", "Chimboy", "Shumanay", "Ellikqalʼa",
  ],
  region_xorazm: [
    "Bogʻot", "Gurlan", "Xonqa", "Hazorasp", "Xiva", "Qoʻshkoʻpir", "Shovot",
    "Urganch", "Yangiariq", "Yangibozor", "Tuproqqalʼa",
  ],
  region_navoiy: [
    "Konimex", "Qiziltepa", "Xatirchi", "Navbahor", "Karmana", "Nurota",
    "Tomdi", "Uchquduq",
  ],
  region_bukhara: [
    "Olot", "Buxoro", "Gʻijduvon", "Jondor", "Kogon", "Qorakoʻl",
    "Qorovulbozor", "Peshku", "Romitan", "Shofirkon", "Vobkent",
  ],
  region_samarqand: [
    "Bulungʻur", "Ishtixon", "Jomboy", "Kattaqoʻrgʻon", "Qoʻshrabot", "Narpay",
    "Nurobod", "Oqdaryo", "Paxtachi", "Payariq", "Pastdargʻom", "Samarqand",
    "Toyloq", "Urgut",
  ],
  region_qashqadaryo: [
    "Chiroqchi", "Dehqonobod", "Gʻuzor", "Qamashi", "Qarshi", "Koson", "Kasbi",
    "Kitob", "Mirishkor", "Muborak", "Nishon", "Shahrisabz", "Yakkabogʻ",
    "Koʻkdala",
  ],
  region_surxondaryo: [
    "Angor", "Bandixon", "Boysun", "Denov", "Jarqoʻrgʻon", "Qiziriq",
    "Qumqoʻrgʻon", "Muzrabot", "Oltinsoy", "Sariosiyo", "Sherobod", "Shoʻrchi",
    "Termiz", "Uzun",
  ],
  region_jizzakh: [
    "Arnasoy", "Baxmal", "Doʻstlik", "Forish", "Gʻallaorol", "Sharof Rashidov",
    "Mirzachoʻl", "Paxtakor", "Yangiobod", "Zomin", "Zafarobod", "Zarbdor",
  ],
  region_sirdaryo: [
    "Oqoltin", "Boyovut", "Guliston", "Xovos", "Mirzaobod", "Sardoba",
    "Sayxunobod", "Sirdaryo",
  ],
  region_tashkent: [
    "Bekobod", "Boʻstonliq", "Boʻka", "Chinoz", "Qibray", "Ohangaron",
    "Oqqoʻrgʻon", "Parkent", "Piskent", "Quyi Chirchiq", "Zangiota",
    "Oʻrta Chirchiq", "Yangiyoʻl", "Yuqori Chirchiq", "Toshkent",
  ],
  region_namangan: [
    "Chortoq", "Chust", "Kosonsoy", "Mingbuloq", "Namangan", "Norin", "Pop",
    "Toʻraqoʻrgʻon", "Uchqoʻrgʻon", "Uychi", "Yangiqoʻrgʻon",
  ],
  region_fergana: [
    "Oltiariq", "Bagʻdod", "Beshariq", "Buvayda", "Dangʻara", "Fargʻona",
    "Furqat", "Qoʻshtepa", "Quva", "Rishton", "Soʻx", "Toshloq", "Uchkoʻprik",
    "Oʻzbekiston", "Yozyovon",
  ],
  region_andijan: [
    "Andijon", "Asaka", "Baliqchi", "Boʻston", "Buloqboshi", "Izboskan",
    "Jalaquduq", "Xoʻjaobod", "Qoʻrgʻontepa", "Marhamat", "Oltinkoʻl",
    "Paxtaobod", "Shahrixon", "Ulugʻnor",
  ],
  region_tashkent_city: [
    "Bektemir", "Chilonzor", "Yashnobod", "Mirobod", "Mirzo Ulugʻbek",
    "Sergeli", "Shayxontohur", "Olmazor", "Uchtepa", "Yakkasaroy", "Yunusobod",
    "Yangihayot",
  ],
};

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[ʻʼ’‘`´']/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const districts = Object.entries(districtNames).flatMap(([parent, names]) =>
  names.map((name, index) => ({
    id: `district_${parent.slice("region_".length)}_${slug(name)}`,
    name,
    ru: name,
    en: `${name} District`,
    parent,
    sort: index,
  })),
);

export const LEGACY_TASHKENT_DISTRICT_IDS = [
  "yunusobod", "yashnobod", "olmazor", "shayxontohur", "mirzo_ulugbek",
  "mirobod", "oloniy", "yaqutavod", "uchqun", "sergeli", "mirobodtosh",
  "bektemir", "yashil", "shanoyi",
];

export const PLACE_ROWS = [
  ...regions.map((place, sort) => ({
    ...place,
    kind: "region",
    parent: "",
    sort,
    active: true,
  })),
  ...cities.map((place) => ({
    ...place,
    kind: "city",
    sort: 0,
    active: true,
  })),
  ...districts.map((place) => ({
    ...place,
    kind: "district",
    lat: 0,
    lng: 0,
    active: true,
  })),
];

export const REGION_COUNT = regions.length;
export const DISTRICT_COUNT = districts.length;
