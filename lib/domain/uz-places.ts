import "server-only";

import type { Place } from "./types";

type P = Omit<Place, "active" | "sort"> & { sort?: number; active?: boolean };

function p(x: P): Place {
  return { active: true, sort: 0, ...x };
}

// Uzbekistan administrative units used by location pickers and geocoding fallback.
// Kept in-project so selectors work even when the Appwrite `places` collection is empty/missing.
const REGIONS: Place[] = [
  p({ id: "toshkent-shahri", name: "Toshkent shahri", ru: "Город Ташкент", en: "Tashkent City", kind: "region", parent: "", lat: 41.2995, lng: 69.2401, sort: 1 }),
  p({ id: "toshkent-viloyati", name: "Toshkent viloyati", ru: "Ташкентская область", en: "Tashkent Region", kind: "region", parent: "", lat: 41.05, lng: 69.35, sort: 2 }),
  p({ id: "andijon-viloyati", name: "Andijon viloyati", ru: "Андижанская область", en: "Andijan Region", kind: "region", parent: "", lat: 40.7821, lng: 72.3442, sort: 3 }),
  p({ id: "buxoro-viloyati", name: "Buxoro viloyati", ru: "Бухарская область", en: "Bukhara Region", kind: "region", parent: "", lat: 39.7681, lng: 64.4556, sort: 4 }),
  p({ id: "fargona-viloyati", name: "Farg'ona viloyati", ru: "Ферганская область", en: "Fergana Region", kind: "region", parent: "", lat: 40.3864, lng: 71.7864, sort: 5 }),
  p({ id: "jizzax-viloyati", name: "Jizzax viloyati", ru: "Джизакская область", en: "Jizzakh Region", kind: "region", parent: "", lat: 40.125, lng: 67.88, sort: 6 }),
  p({ id: "xorazm-viloyati", name: "Xorazm viloyati", ru: "Хорезмская область", en: "Khorezm Region", kind: "region", parent: "", lat: 41.55, lng: 60.6333, sort: 7 }),
  p({ id: "namangan-viloyati", name: "Namangan viloyati", ru: "Наманганская область", en: "Namangan Region", kind: "region", parent: "", lat: 40.9983, lng: 71.6726, sort: 8 }),
  p({ id: "navoiy-viloyati", name: "Navoiy viloyati", ru: "Навоийская область", en: "Navoi Region", kind: "region", parent: "", lat: 40.0844, lng: 65.3792, sort: 9 }),
  p({ id: "qashqadaryo-viloyati", name: "Qashqadaryo viloyati", ru: "Кашкадарьинская область", en: "Kashkadarya Region", kind: "region", parent: "", lat: 38.86, lng: 65.8, sort: 10 }),
  p({ id: "qoraqalpogiston", name: "Qoraqalpog'iston Respublikasi", ru: "Республика Каракалпакстан", en: "Karakalpakstan", kind: "region", parent: "", lat: 42.4619, lng: 59.6166, sort: 11 }),
  p({ id: "samarqand-viloyati", name: "Samarqand viloyati", ru: "Самаркандская область", en: "Samarkand Region", kind: "region", parent: "", lat: 39.6542, lng: 66.9597, sort: 12 }),
  p({ id: "sirdaryo-viloyati", name: "Sirdaryo viloyati", ru: "Сырдарьинская область", en: "Syrdarya Region", kind: "region", parent: "", lat: 40.4897, lng: 68.7842, sort: 13 }),
  p({ id: "surxondaryo-viloyati", name: "Surxondaryo viloyati", ru: "Сурхандарьинская область", en: "Surkhandarya Region", kind: "region", parent: "", lat: 37.2242, lng: 67.2783, sort: 14 }),
];

const CITIES: Place[] = [
  p({ id: "toshkent", name: "Toshkent", ru: "Ташкент", en: "Tashkent", kind: "city", parent: "toshkent-shahri", lat: 41.2995, lng: 69.2401, sort: 1 }),
  p({ id: "nurafshon", name: "Nurafshon", ru: "Нурафшон", en: "Nurafshon", kind: "city", parent: "toshkent-viloyati", lat: 41.042, lng: 69.357, sort: 1 }),
  p({ id: "andijon", name: "Andijon", ru: "Андижан", en: "Andijan", kind: "city", parent: "andijon-viloyati", lat: 40.7821, lng: 72.3442, sort: 1 }),
  p({ id: "buxoro", name: "Buxoro", ru: "Бухара", en: "Bukhara", kind: "city", parent: "buxoro-viloyati", lat: 39.7681, lng: 64.4556, sort: 1 }),
  p({ id: "fargona", name: "Farg'ona", ru: "Фергана", en: "Fergana", kind: "city", parent: "fargona-viloyati", lat: 40.3864, lng: 71.7864, sort: 1 }),
  p({ id: "jizzax", name: "Jizzax", ru: "Джизак", en: "Jizzakh", kind: "city", parent: "jizzax-viloyati", lat: 40.125, lng: 67.88, sort: 1 }),
  p({ id: "urganch", name: "Urganch", ru: "Ургенч", en: "Urgench", kind: "city", parent: "xorazm-viloyati", lat: 41.55, lng: 60.6333, sort: 1 }),
  p({ id: "namangan", name: "Namangan", ru: "Наманган", en: "Namangan", kind: "city", parent: "namangan-viloyati", lat: 40.9983, lng: 71.6726, sort: 1 }),
  p({ id: "navoiy", name: "Navoiy", ru: "Навои", en: "Navoi", kind: "city", parent: "navoiy-viloyati", lat: 40.0844, lng: 65.3792, sort: 1 }),
  p({ id: "qarshi", name: "Qarshi", ru: "Карши", en: "Karshi", kind: "city", parent: "qashqadaryo-viloyati", lat: 38.86, lng: 65.8, sort: 1 }),
  p({ id: "nukus", name: "Nukus", ru: "Нукус", en: "Nukus", kind: "city", parent: "qoraqalpogiston", lat: 42.4619, lng: 59.6166, sort: 1 }),
  p({ id: "samarqand", name: "Samarqand", ru: "Самарканд", en: "Samarkand", kind: "city", parent: "samarqand-viloyati", lat: 39.6542, lng: 66.9597, sort: 1 }),
  p({ id: "guliston", name: "Guliston", ru: "Гулистан", en: "Gulistan", kind: "city", parent: "sirdaryo-viloyati", lat: 40.4897, lng: 68.7842, sort: 1 }),
  p({ id: "termiz", name: "Termiz", ru: "Термез", en: "Termez", kind: "city", parent: "surxondaryo-viloyati", lat: 37.2242, lng: 67.2783, sort: 1 }),
];

const DISTRICTS: Place[] = [
  p({ id: "toshkent-bektemir", name: "Bektemir tumani", ru: "Бектемирский район", en: "Bektemir district", kind: "district", parent: "toshkent", lat: 41.2214, lng: 69.3347, sort: 1 }),
  p({ id: "toshkent-chilonzor", name: "Chilonzor tumani", ru: "Чиланзарский район", en: "Chilanzar district", kind: "district", parent: "toshkent", lat: 41.2756, lng: 69.2033, sort: 2 }),
  p({ id: "toshkent-mirobod", name: "Mirobod tumani", ru: "Мирабадский район", en: "Mirobod district", kind: "district", parent: "toshkent", lat: 41.2944, lng: 69.2797, sort: 3 }),
  p({ id: "toshkent-mirzo-ulugbek", name: "Mirzo Ulug'bek tumani", ru: "Мирзо-Улугбекский район", en: "Mirzo Ulugbek district", kind: "district", parent: "toshkent", lat: 41.3386, lng: 69.3347, sort: 4 }),
  p({ id: "toshkent-olmazor", name: "Olmazor tumani", ru: "Алмазарский район", en: "Olmazor district", kind: "district", parent: "toshkent", lat: 41.3461, lng: 69.195, sort: 5 }),
  p({ id: "toshkent-sergeli", name: "Sergeli tumani", ru: "Сергелийский район", en: "Sergeli district", kind: "district", parent: "toshkent", lat: 41.2147, lng: 69.2231, sort: 6 }),
  p({ id: "toshkent-shayxontohur", name: "Shayxontohur tumani", ru: "Шайхантахурский район", en: "Shaykhontohur district", kind: "district", parent: "toshkent", lat: 41.3228, lng: 69.2539, sort: 7 }),
  p({ id: "toshkent-uchtepa", name: "Uchtepa tumani", ru: "Учтепинский район", en: "Uchtepa district", kind: "district", parent: "toshkent", lat: 41.2931, lng: 69.1686, sort: 8 }),
  p({ id: "toshkent-yakkasaroy", name: "Yakkasaroy tumani", ru: "Яккасарайский район", en: "Yakkasaray district", kind: "district", parent: "toshkent", lat: 41.2828, lng: 69.2589, sort: 9 }),
  p({ id: "toshkent-yangihayot", name: "Yangihayot tumani", ru: "Янгихаётский район", en: "Yangihayot district", kind: "district", parent: "toshkent", lat: 41.2022, lng: 69.2017, sort: 10 }),
  p({ id: "toshkent-yashnobod", name: "Yashnobod tumani", ru: "Яшнабадский район", en: "Yashnobod district", kind: "district", parent: "toshkent", lat: 41.2939, lng: 69.3361, sort: 11 }),
  p({ id: "toshkent-yunusobod", name: "Yunusobod tumani", ru: "Юнусабадский район", en: "Yunusabad district", kind: "district", parent: "toshkent", lat: 41.3636, lng: 69.2881, sort: 12 }),
];

export const UZ_PLACES: Place[] = [...REGIONS, ...CITIES, ...DISTRICTS];

export function staticPlaces() {
  return {
    regions: REGIONS,
    cities: CITIES,
    districts: DISTRICTS,
    byId: new Map(UZ_PLACES.map((place) => [place.id, place])),
  };
}

export function staticPlacesByParent(parent: string): Place[] {
  return UZ_PLACES.filter((place) => place.parent === parent && place.active);
}

export function staticRegions(): Place[] {
  return REGIONS;
}
