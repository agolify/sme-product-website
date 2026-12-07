import { categoryBannerImage } from "@/lib/category-assets";

export default function CategoryBanner({ name, description, image }: { name: string; description?: string; image?: string }) {
  const banner = categoryBannerImage(name, image);
  return <section aria-label={name + " category"} className="mb-6 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
    {banner ? <img src={banner} alt="" aria-hidden="true" loading="eager" decoding="async" className="block h-auto w-full object-contain" /> : null}
    <div className="border-t border-border px-5 py-4 sm:px-7 sm:py-5">
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Dawa equipment catalogue</p>
      <h1 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">{name}</h1>
      {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>}
    </div>
  </section>;
}
