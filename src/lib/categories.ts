export const categorySlug = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const categoryPath = (category: string | { slug?: string; name: string; parent?: { slug?: string } | string | null }) => {
  if (typeof category === "string") return `/categories/${categorySlug(category)}`;
  const slug = category.slug || categorySlug(category.name);
  const parentSlug = typeof category.parent === "object" && category.parent ? category.parent.slug : undefined;
  return parentSlug ? `/categories/${parentSlug}/${slug}` : `/categories/${slug}`;
};
