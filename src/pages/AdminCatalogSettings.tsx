import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiClient, type CatalogCategory, type HomepageSettings, type HomepageSlide } from "@/lib/api";
import { categoryBannerImage } from "@/lib/category-assets";

type AdminCatalogSettingsProps = { view: "categories" | "homepage" };
type CategoryDraft = { _id?: string; name: string; slug: string; parent: string; description: string; bannerImage: string; legacyNames: string; sortOrder: string; seoTitle: string; seoDescription: string; isActive: boolean };
const emptyCategory: CategoryDraft = { name: "", slug: "", parent: "none", description: "", bannerImage: "", legacyNames: "", sortOrder: "0", seoTitle: "", seoDescription: "", isActive: true };
const slideDefaults: HomepageSlide[] = [
  { image: "/hero/hero1.jfif", eyebrow: "Coffee equipment", title: "Commercial Coffee Machines", description: "Brew more. Serve better.", action: "Browse coffee equipment", href: "/products", enabled: true, sortOrder: 0 },
  { image: "/hero/hero2.jfif", eyebrow: "Commercial equipment", title: "Commercial Kitchen & Refrigeration Equipment", description: "Keep your business running smoothly.", action: "Browse kitchen equipment", href: "/products", enabled: true, sortOrder: 1 },
  { image: "/hero/hero3.jfif", eyebrow: "Refurbished equipment", title: "Refurbished Equipment", description: "Smarter investment for your business.", action: "Browse refurbished products", href: "/products?condition=Refurbished", enabled: true, sortOrder: 2 },
];

export default function AdminCatalogSettings({ view }: AdminCatalogSettingsProps) {
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft>(emptyCategory);
  const [slides, setSlides] = useState<HomepageSlide[]>(slideDefaults);
  const [featuredCategorySlugs, setFeaturedCategorySlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const categoryPreview = categoryBannerImage(categoryDraft.name, categoryDraft.bannerImage);

  const loadCategories = async () => {
    const [managed, visible] = await Promise.all([apiClient.getManagedCategories(), apiClient.getCategories()]);
    setCategories([...managed, ...visible.filter((category) => !category.isManaged)]);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.getManagedCategories(),
      apiClient.getCategories(),
      view === "homepage" ? apiClient.getHomepageSettings() : Promise.resolve(null),
    ]).then(([managed, visible, settings]) => {
      if (!active) return;
      setCategories([...managed, ...visible.filter((category) => !category.isManaged)]);
      if (settings) {
        setSlides(settings.heroSlides?.length ? settings.heroSlides : slideDefaults);
        setFeaturedCategorySlugs(settings.featuredCategorySlugs || []);
      }
      setError("");
    }).catch((requestError) => { if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load settings."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [view]);

  const editCategory = (category: CatalogCategory) => {
    setNotice("");
    setCategoryDraft({
      _id: category.isManaged ? category._id : undefined,
      name: category.name,
      slug: category.isManaged ? category.slug : "",
      parent: typeof category.parent === "string" ? category.parent : category.parent?._id || "none",
      description: category.description || "",
      bannerImage: category.bannerImage || "",
      legacyNames: category.isManaged ? "" : category.name,
      sortOrder: String(category.sortOrder || 0),
      seoTitle: category.seoTitle || "",
      seoDescription: category.seoDescription || "",
      isActive: category.isActive !== false,
    });
  };

  const saveCategory = async () => {
    if (!categoryDraft.name.trim()) { setError("Enter a category name."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = {
        name: categoryDraft.name.trim(), slug: categoryDraft.slug.trim() || undefined,
        parent: categoryDraft.parent === "none" ? null : categoryDraft.parent,
        description: categoryDraft.description, bannerImage: categoryDraft.bannerImage.trim(),
        legacyNames: categoryDraft.legacyNames.split(",").map((item) => item.trim()).filter(Boolean),
        sortOrder: Number(categoryDraft.sortOrder) || 0, seoTitle: categoryDraft.seoTitle, seoDescription: categoryDraft.seoDescription, isActive: categoryDraft.isActive,
      };
      if (categoryDraft._id) await apiClient.updateCategory(categoryDraft._id, payload);
      else await apiClient.createCategory(payload);
      setCategoryDraft(emptyCategory); await loadCategories(); setNotice("Category saved. Existing products with matching legacy names remain discoverable.");
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Category could not be saved."); }
    finally { setSaving(false); }
  };

  const archiveCategory = async (category: CatalogCategory) => {
    if (!category.isManaged || !window.confirm(`Archive “${category.name}”? Existing products and links will remain stored.`)) return;
    setError(""); setNotice("");
    try { await apiClient.archiveCategory(category._id); await loadCategories(); setNotice("Category archived."); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Category could not be archived."); }
  };

  const saveHomepage = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const orderedSlides = slides.map((slide, index) => ({ ...slide, sortOrder: index }));
      await apiClient.updateHomepageSettings({ heroSlides: orderedSlides, featuredCategorySlugs });
      setSlides(orderedSlides); setNotice("Homepage settings saved.");
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Homepage settings could not be saved."); }
    finally { setSaving(false); }
  };

  const editSlide = (index: number, changes: Partial<HomepageSlide>) => setSlides((current) => current.map((slide, itemIndex) => itemIndex === index ? { ...slide, ...changes } : slide));

  if (loading) return <Card><CardContent className="p-6"><p role="status">Loading catalogue settings…</p></CardContent></Card>;

  return <div className="space-y-6">
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">{notice}</p>}

    {view === "categories" ? <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
      <Card><CardHeader><CardTitle>Category structure</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Existing legacy categories stay visible until they are intentionally matched. Use “Map legacy” to preserve those names while assigning products to a new category.</p>
        {categories.map((category) => <div key={category._id} className="flex flex-col justify-between gap-3 rounded-md border border-border p-3 sm:flex-row sm:items-center">
          <div><p className="font-medium">{category.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{category.productCount ?? 0} products · {category.isManaged ? category.isActive === false ? "Archived" : "Managed" : "Legacy value"}</p></div>
          <div className="flex gap-2">{!category.isManaged && <Button size="sm" variant="outline" onClick={() => editCategory(category)}>Map legacy</Button>}{category.isManaged && <><Button size="sm" variant="outline" onClick={() => editCategory(category)}>Edit</Button>{category.isActive !== false && <Button size="sm" variant="outline" onClick={() => archiveCategory(category)}>Archive</Button>}</>}</div>
        </div>)}
        {!categories.length && <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">No categories or products are available yet.</p>}
      </CardContent></Card>

      <Card><CardHeader><CardTitle>{categoryDraft._id ? "Edit category" : "Create category"}</CardTitle></CardHeader><CardContent className="space-y-3">
        <Input aria-label="Category name" placeholder="Category name" value={categoryDraft.name} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} />
        <Input aria-label="URL slug" placeholder="URL slug (generated from name if blank)" value={categoryDraft.slug} onChange={(event) => setCategoryDraft({ ...categoryDraft, slug: event.target.value })} />
        <label className="block text-sm font-medium">Parent category<Select value={categoryDraft.parent} onValueChange={(value) => setCategoryDraft({ ...categoryDraft, parent: value })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Top-level category</SelectItem>{categories.filter((item) => item.isManaged && item.isActive !== false && !item.parent && item._id !== categoryDraft._id).map((item) => <SelectItem key={item._id} value={item._id}>{item.name}</SelectItem>)}</SelectContent></Select></label>
        <Textarea aria-label="Category introduction" placeholder="Short category description" value={categoryDraft.description} onChange={(event) => setCategoryDraft({ ...categoryDraft, description: event.target.value })} />
        {categoryPreview && <div className="overflow-hidden rounded-md border border-border bg-muted"><img src={categoryPreview} alt="" aria-hidden="true" loading="lazy" decoding="async" className="block h-auto w-full object-contain" /></div>}
        <Input aria-label="Category banner image URL" placeholder="Category strip, e.g. /hero/hero-strip1.jfif" value={categoryDraft.bannerImage} onChange={(event) => setCategoryDraft({ ...categoryDraft, bannerImage: event.target.value })} />
        <p className="text-xs text-muted-foreground">Category strips use the separate hero-strip1, hero-strip2 and hero-strip3 artwork. Homepage hero images are not used here.</p>
        <Input aria-label="Legacy category names" placeholder="Legacy names to match (comma separated)" value={categoryDraft.legacyNames} onChange={(event) => setCategoryDraft({ ...categoryDraft, legacyNames: event.target.value })} />
        <Input aria-label="Category ordering" type="number" placeholder="Display order" value={categoryDraft.sortOrder} onChange={(event) => setCategoryDraft({ ...categoryDraft, sortOrder: event.target.value })} />
        <Input aria-label="SEO title" placeholder="SEO title (optional)" value={categoryDraft.seoTitle} onChange={(event) => setCategoryDraft({ ...categoryDraft, seoTitle: event.target.value })} />
        <Textarea aria-label="SEO description" placeholder="SEO description (optional)" value={categoryDraft.seoDescription} onChange={(event) => setCategoryDraft({ ...categoryDraft, seoDescription: event.target.value })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={categoryDraft.isActive} onChange={(event) => setCategoryDraft({ ...categoryDraft, isActive: event.target.checked })} />Category is visible to customers</label>
        <div className="flex flex-wrap gap-2"><Button onClick={saveCategory} disabled={saving}>{saving ? "Saving…" : categoryDraft._id ? "Save category" : "Create category"}</Button><Button variant="outline" onClick={() => setCategoryDraft(emptyCategory)}>Clear</Button></div>
      </CardContent></Card>
    </div> : <div className="space-y-6">
      <Card><CardHeader><CardTitle>Homepage hero slides</CardTitle></CardHeader><CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground">Homepage hero artwork is in <code>/hero</code> and already includes its headline, copy and call to action. It is shown intact without a text overlay. The fields below provide accessible slide labels and destinations; use links within the Dawa website.</p>
        {slides.map((slide, index) => <fieldset key={`${slide._id || slide.image}-${index}`} className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Slide {index + 1}</legend>
          <div className="overflow-hidden rounded-md border border-border bg-muted md:col-span-2"><img src={slide.image} alt="" aria-hidden="true" loading="lazy" decoding="async" className="block max-h-72 w-full object-contain" /></div>
          <Input aria-label={`Slide ${index + 1} image`} placeholder="Image URL or /hero/... path" value={slide.image} onChange={(event) => editSlide(index, { image: event.target.value })} />
          <Input aria-label={`Slide ${index + 1} eyebrow`} placeholder="Short category label" value={slide.eyebrow} onChange={(event) => editSlide(index, { eyebrow: event.target.value })} />
          <Input aria-label={`Slide ${index + 1} title`} placeholder="Headline" value={slide.title} onChange={(event) => editSlide(index, { title: event.target.value })} />
          <Input aria-label={`Slide ${index + 1} button label`} placeholder="Button text" value={slide.action} onChange={(event) => editSlide(index, { action: event.target.value })} />
          <Textarea aria-label={`Slide ${index + 1} description`} placeholder="Description" value={slide.description} onChange={(event) => editSlide(index, { description: event.target.value })} />
          <Input aria-label={`Slide ${index + 1} destination`} placeholder="Internal destination, e.g. /products" value={slide.href} onChange={(event) => editSlide(index, { href: event.target.value })} />
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={slide.enabled} onChange={(event) => editSlide(index, { enabled: event.target.checked })} />Show this slide</label>
          <div className="flex items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={() => setSlides((current) => { const next = [...current]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; })}>Move up</Button><Button type="button" variant="outline" size="sm" disabled={index === slides.length - 1} onClick={() => setSlides((current) => { const next = [...current]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; return next; })}>Move down</Button><Button type="button" variant="outline" size="sm" onClick={() => setSlides((current) => current.filter((_, slideIndex) => slideIndex !== index))}>Remove</Button></div>
        </fieldset>)}
        {slides.length < 5 && <Button type="button" variant="outline" onClick={() => setSlides((current) => [...current, { ...slideDefaults[current.length % slideDefaults.length], title: "New homepage slide", enabled: false, sortOrder: current.length }])}>Add slide</Button>}
        <div className="border-t border-border pt-4"><h3 className="font-semibold">Featured homepage categories</h3><p className="mt-1 text-sm text-muted-foreground">Choose top-level categories to prioritize in the homepage category row.</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{categories.filter((category) => category.isManaged && category.isActive !== false && !category.parent).map((category) => <label key={category._id} className="flex items-center gap-2 rounded border border-border p-2 text-sm"><input type="checkbox" checked={featuredCategorySlugs.includes(category.slug)} onChange={(event) => setFeaturedCategorySlugs((current) => event.target.checked ? [...current, category.slug] : current.filter((slug) => slug !== category.slug))} />{category.name}</label>)}</div></div>
        <Button onClick={saveHomepage} disabled={saving}>{saving ? "Saving…" : "Save homepage settings"}</Button>
      </CardContent></Card>
    </div>}
  </div>;
}
