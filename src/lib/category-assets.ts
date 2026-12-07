const isHomepageHero = (image: string) => /(?:^|\/)hero[123]\.jfif(?:$|[?#])/i.test(image);

export function categoryBannerImage(name: string, configuredImage?: string) {
  if (configuredImage && !isHomepageHero(configuredImage)) return configuredImage;
  const category = name.toLowerCase();
  if (/coffee|espresso|grinder/.test(category)) return "/hero/hero-strip1.jfif";
  if (/refrigerat|freezer|ice maker|kitchen|oven|pizza|food warm|bain marie|grill|mixer/.test(category)) return "/hero/hero-strip2.jfif";
  if (/refurbished|used equipment/.test(category)) return "/hero/hero-strip3.jfif";
  return undefined;
}
