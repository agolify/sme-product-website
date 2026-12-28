import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ProductCard, { type Product } from "@/components/ProductCard";
import CategoryBanner from "@/components/CategoryBanner";
import CategoryNavigation from "@/components/CategoryNavigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiClient, type CatalogCategory, type ProductPage } from "@/lib/api";
import { setPageMetadata } from "@/lib/seo";
import { categoryPath, categorySlug } from "@/lib/categories";
import { Search } from "lucide-react";
import { ProductGridSkeleton } from "@/components/ProductSkeletons";
import { Skeleton } from "@/components/ui/skeleton";

const Category = () => {
  const { slug = "", parentSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [result, setResult] = useState<ProductPage["pagination"]>({ page: 1, limit: 24, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [categoryError, setCategoryError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const [brandInput, setBrandInput] = useState(searchParams.get("brand") || "");
  const [minPriceInput, setMinPriceInput] = useState(searchParams.get("minPrice") || "");
  const [maxPriceInput, setMaxPriceInput] = useState(searchParams.get("maxPrice") || "");

  useEffect(() => {
    setSearchInput(searchParams.get("q") || "");
    setBrandInput(searchParams.get("brand") || "");
    setMinPriceInput(searchParams.get("minPrice") || "");
    setMaxPriceInput(searchParams.get("maxPrice") || "");
  }, [queryString]);

  useEffect(() => {
    let active = true;
    apiClient.getCategories().then((items) => { if (active) setCategories(items.filter((item) => item.isActive !== false)); })
      .catch((requestError) => { console.error("Failed to load categories:", requestError); if (active) setCategoryError(true); });
    return () => { active = false; };
  }, []);

  const category = useMemo(() => categories.find((item) => item.slug === slug || (item.previousSlugs || []).includes(slug) || categorySlug(item.name) === slug || (item.legacyNames || []).some((name) => categorySlug(name) === slug)), [categories, slug]);
  const children = categories.filter((item) => {
    const parentId = typeof item.parent === "string" ? item.parent : item.parent?._id;
    return parentId === category?._id && (item.productCount ?? 0) > 0;
  });

  useEffect(() => {
    const hasFilters = [...searchParams.keys()].some((key) => key !== "page" && key !== "sort");
    const name = category?.name || "Commercial equipment";
    setPageMetadata({
      title: category?.seoTitle || `${name} in Kenya | Dawa Coffee Machines`,
      description: category?.seoDescription || category?.description || `Browse ${name.toLowerCase()} available from Dawa Coffee Machines in Nairobi, Kenya. Contact us to confirm current price and availability.`,
      path: category ? categoryPath(category) : `/categories/${slug}`,
      robots: category && (category.productCount ?? 0) > 0 && (!parentSlug || (typeof category.parent === "object" && category.parent && (category.parent.slug === parentSlug || (category.parent.previousSlugs || []).includes(parentSlug)))) && !hasFilters ? "index, follow" : "noindex, follow",
    });
  }, [category, slug, queryString]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    const params = Object.fromEntries(searchParams.entries());
    apiClient.searchProducts({
      category: slug,
      q: params.q,
      condition: params.condition,
      brand: params.brand,
      availability: params.availability,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      sort: params.sort,
      page: Number(params.page) || 1,
      limit: 24,
    }).then((response) => {
      if (active) { setProducts(response.items); setResult(response.pagination); }
    }).catch((requestError) => {
      console.error("Failed to load category products:", requestError);
      if (active) setError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, queryString, retry]);

  const updateFilter = (key: string, value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    next.delete("page");
    setSearchParams(next);
  };
  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const values = { q: searchInput.trim(), brand: brandInput.trim(), minPrice: minPriceInput, maxPrice: maxPriceInput };
    Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    next.delete("page");
    setSearchParams(next);
  };
  const goToPage = (page: number) => {
    const next = new URLSearchParams(searchParams);
    if (page > 1) next.set("page", String(page)); else next.delete("page");
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const parentCategory = typeof category?.parent === "object" && category.parent ? category.parent : undefined;

  return (
    <main className="min-h-[60vh] bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground"><Link to="/" className="hover:text-primary">Home</Link><span aria-hidden="true"> / </span><Link to="/products" className="hover:text-primary">Products</Link>{parentCategory && <><span aria-hidden="true"> / </span><Link to={categoryPath(parentCategory)} className="hover:text-primary">{parentCategory.name}</Link></>}<span aria-hidden="true"> / </span><span>{category?.name || "Category"}</span></nav>
        {category ? <CategoryBanner name={category.name} description={category.description || `Explore ${category.name.toLowerCase()} for cafés, restaurants and businesses. Contact Dawa to confirm specifications and current availability.`} image={category.bannerImage} /> : categoryError ? <div className="mb-6 rounded-lg border border-border bg-muted p-6"><h1 className="text-2xl font-bold">Equipment categories</h1></div> : <div role="status" aria-label="Loading category" className="mb-6 space-y-3 rounded-lg border border-border bg-card p-6"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-4 w-full max-w-2xl" /><Skeleton className="h-4 w-4/5 max-w-xl" /></div>}

        {children.length > 0 && <section className="mb-6" aria-labelledby="subcategory-heading"><h2 id="subcategory-heading" className="mb-3 text-lg font-semibold">Browse {category?.name} subcategories</h2><div className="flex flex-wrap gap-2">{children.map((child) => <Link key={child._id} to={categoryPath(child)} className="rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-primary hover:text-primary">{child.name}{child.productCount !== undefined ? <span className="ml-2 text-xs text-muted-foreground">{child.productCount}</span> : null}</Link>)}</div></section>}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[235px_minmax(0,1fr)] lg:gap-7">
          <CategoryNavigation variant="desktop" categories={categories.filter((item) => (item.productCount ?? 0) > 0)} activeCategory={category?.name} />
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
              <div><p className="text-sm text-muted-foreground">{loading ? "Loading category products…" : `${result.total} ${result.total === 1 ? "product" : "products"}`}</p>{category && <h2 className="mt-1 text-xl font-semibold">Available {category.name.toLowerCase()}</h2>}</div>
            </div>
            <form onSubmit={submitFilters} className="mb-5 grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="sm:col-span-2 xl:col-span-3"><label htmlFor="category-search" className="mb-1.5 block text-sm font-medium">Search within {category?.name || "this category"}</label><div className="flex gap-2"><Input id="category-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Product, brand, model or spare part" /><Button type="submit"><Search className="mr-2 h-4 w-4" />Search</Button></div></div>
              <div><label htmlFor="category-brand" className="mb-1.5 block text-sm font-medium">Brand</label><Input id="category-brand" value={brandInput} onChange={(event) => setBrandInput(event.target.value)} placeholder="Any brand" /></div>
              <div><label htmlFor="category-condition" className="mb-1.5 block text-sm font-medium">Condition</label><Select value={searchParams.get("condition") || "All"} onValueChange={(value) => updateFilter("condition", value === "All" ? undefined : value)}><SelectTrigger id="category-condition"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="All">Any condition</SelectItem>{["New", "Refurbished", "Used", "Excellent", "Good", "Fair"].map((condition) => <SelectItem key={condition} value={condition}>{condition}</SelectItem>)}</SelectContent></Select></div>
              <div><label htmlFor="category-availability" className="mb-1.5 block text-sm font-medium">Availability</label><Select value={searchParams.get("availability") || "all"} onValueChange={(value) => updateFilter("availability", value === "all" ? undefined : value)}><SelectTrigger id="category-availability"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any availability</SelectItem><SelectItem value="in-stock">In stock</SelectItem><SelectItem value="out-of-stock">Currently unavailable</SelectItem></SelectContent></Select></div>
              <div><label htmlFor="category-min-price" className="mb-1.5 block text-sm font-medium">Minimum price (KES)</label><Input id="category-min-price" type="number" min="0" inputMode="numeric" value={minPriceInput} onChange={(event) => setMinPriceInput(event.target.value)} /></div>
              <div><label htmlFor="category-max-price" className="mb-1.5 block text-sm font-medium">Maximum price (KES)</label><Input id="category-max-price" type="number" min="0" inputMode="numeric" value={maxPriceInput} onChange={(event) => setMaxPriceInput(event.target.value)} /></div>
              <div><label htmlFor="category-sort" className="mb-1.5 block text-sm font-medium">Sort by</label><Select value={searchParams.get("sort") || (searchParams.get("q") ? "relevance" : "newest")} onValueChange={(value) => updateFilter("sort", value === "newest" ? undefined : value)}><SelectTrigger id="category-sort"><SelectValue /></SelectTrigger><SelectContent>{searchParams.get("q") && <SelectItem value="relevance">Most relevant</SelectItem>}<SelectItem value="newest">Recently added</SelectItem><SelectItem value="price-asc">Price: low to high</SelectItem><SelectItem value="price-desc">Price: high to low</SelectItem><SelectItem value="name-asc">Name: A to Z</SelectItem></SelectContent></Select></div>
              <div className="flex items-end gap-2"><Button type="submit" variant="outline">Apply filters</Button><Button type="button" variant="ghost" onClick={() => { setSearchInput(""); setBrandInput(""); setMinPriceInput(""); setMaxPriceInput(""); setSearchParams({}); }}>Clear</Button></div>
            </form>
            {loading ? <ProductGridSkeleton /> : error ? <div className="rounded-lg border border-border p-8 text-center"><p className="font-medium">Products couldn’t load.</p><p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p><Button variant="outline" className="mt-4" onClick={() => setRetry((value) => value + 1)}>Try again</Button></div> : !category && !categoryError ? null : products.length ? <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 xl:gap-5">{products.map((product) => <ProductCard key={product._id || product.id} product={product} />)}</div>
              {result.pages > 1 && <nav aria-label="Category result pages" className="mt-8 flex items-center justify-center gap-3"><Button variant="outline" disabled={result.page <= 1} onClick={() => goToPage(result.page - 1)}>Previous</Button><span className="text-sm text-muted-foreground">Page {result.page} of {result.pages}</span><Button variant="outline" disabled={result.page >= result.pages} onClick={() => goToPage(result.page + 1)}>Next</Button></nav>}
            </> : <div className="rounded-lg border border-dashed border-border p-8 text-center"><p className="font-medium">{category ? `No ${category.name.toLowerCase()} are currently listed.` : "This category is unavailable."}</p><p className="mt-2 text-sm text-muted-foreground">Browse another category or contact Dawa to ask about availability.</p><div className="mt-4 flex justify-center gap-2"><Button variant="outline" asChild><Link to="/products">Browse all products</Link></Button><Button asChild><Link to="/contact">Contact Dawa</Link></Button></div></div>}
          </div>
        </div>
      </div>
    </main>
  );
};

export default Category;
