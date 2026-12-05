export type PublicService = {
  slug: string;
  category: "Hair" | "Beard" | "Combo" | "Kids" | "Styling";
  nameKey: string;
  titleKey: string;
  descriptionKey: string;
  introKey: string;
  detailKeys: [string, string, string];
};

export const PUBLIC_SERVICES: PublicService[] = [
  {
    slug: "haircut",
    category: "Hair",
    nameKey: "service.haircut.name",
    titleKey: "service.haircut.title",
    descriptionKey: "service.haircut.description",
    introKey: "service.haircut.intro",
    detailKeys: ["service.haircut.detail1", "service.haircut.detail2", "service.haircut.detail3"],
  },
  {
    slug: "beard-trim",
    category: "Beard",
    nameKey: "service.beard.name",
    titleKey: "service.beard.title",
    descriptionKey: "service.beard.description",
    introKey: "service.beard.intro",
    detailKeys: ["service.beard.detail1", "service.beard.detail2", "service.beard.detail3"],
  },
  {
    slug: "hair-and-beard",
    category: "Combo",
    nameKey: "service.combo.name",
    titleKey: "service.combo.title",
    descriptionKey: "service.combo.description",
    introKey: "service.combo.intro",
    detailKeys: ["service.combo.detail1", "service.combo.detail2", "service.combo.detail3"],
  },
  {
    slug: "kids-haircut",
    category: "Kids",
    nameKey: "service.kids.name",
    titleKey: "service.kids.title",
    descriptionKey: "service.kids.description",
    introKey: "service.kids.intro",
    detailKeys: ["service.kids.detail1", "service.kids.detail2", "service.kids.detail3"],
  },
  {
    slug: "styling",
    category: "Styling",
    nameKey: "service.styling.name",
    titleKey: "service.styling.title",
    descriptionKey: "service.styling.description",
    introKey: "service.styling.intro",
    detailKeys: ["service.styling.detail1", "service.styling.detail2", "service.styling.detail3"],
  },
];

export function getPublicService(slug: string): PublicService | undefined {
  return PUBLIC_SERVICES.find((service) => service.slug === slug);
}
