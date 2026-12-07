import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ProductCard, { type Product } from "@/components/ProductCard";
import CategoryNavigation from "@/components/CategoryNavigation";
import { apiClient, type CatalogCategory, type ProductPage } from "@/lib/api";
import { setPageMetadata } from "@/lib/seo";
import { Search, SlidersHorizontal, X } from "lucide-react";

const Products = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") || "");
  const [brand, setBrand] = useState(searchParams.get("brand") || "");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [result, setResult] = useState<ProductPage["pagination"]>({ page: 1, limit: 24, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setSearchTerm(searchParams.get("q") || "");
    setBrand(searchParams.get("brand") || "");
    setMinPrice(searchParams.get("minPrice") || "");
    setMaxPrice(searchParams.get("maxPrice") || "");
  }, [queryString]);

  useEffect(() => {
    apiClient.getCategories().then((items) => setCategories(items.filter((item) => item.isActive !== false && (item.productCount ?? 0) > 0))).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const filtersApplied = [...searchParams.keys()].some((key) => key !== "page" && key !== "sort");
    setPageMetadata({
      title: "Coffee Machines, Spare Parts & Commercial Equipment | Dawa Kenya",
      description: "Browse coffee machines, spare parts, commercial refrigeration and kitchen equipment available from Dawa in Nairobi, Kenya.",
      path: "/products",
      robots: filtersApplied ? "noindex, follow" : "index, follow",
    });
  }, [queryString]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    const params = Object.fromEntries(searchParams.entries());
    apiClient.searchProducts({
      q: params.q,
      category: params.category,
      condition: params.condition,
      brand: params.brand,
      availability: params.availability,
      onSale: params.onSale === "true",
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      sort: params.sort,
      page: Number(params.page) || 1,
      limit: 24,
    }).then((response) => {
      if (active) { setProducts(response.items); setResult(response.pagination); }
    }).catch((requestError) => {
      console.error("Failed to search products:", requestError);
      if (active) setError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [queryString, retry]);

  const updateFilter = (key: string, value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    next.delete("page");
    setSearchParams(next);
  };

  const applyFilters = () => {
    const next = new URLSearchParams(searchParams);
    if (searchTerm.trim()) next.set("q", searchTerm.trim()); else next.delete("q");
    if (brand.trim()) next.set("brand", brand.trim()); else next.delete("brand");
    if (minPrice) next.set("minPrice", minPrice); else next.delete("minPrice");
    if (maxPrice) next.set("maxPrice", maxPrice); else next.delete("maxPrice");
    next.delete("page");
    setSearchParams(next);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    applyFilters();
  };

  const clearFilters = () => {
    setSearchTerm(""); setBrand(""); setMinPrice(""); setMaxPrice("");
    setSearchParams({});
  };

  const goToPage = (page: number) => {
    const next = new URLSearchParams(searchParams);
    if (page > 1) next.set("page", String(page)); else next.delete("page");
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground"><Link to="/" className="hover:text-primary">Home</Link><span aria-hidden="true"> / </span><span>All products</span></nav>
        <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Dawa equipment catalogue</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">Coffee machines, parts &amp; commercial equipment</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Search by product, brand, model or part number. Contact Dawa to confirm current price and availability.</p></div>

        <div className="mb-5 rounded-lg border border-border bg-card p-4 shadow-sm">
          <form onSubmit={submitSearch} role="search" className="grid gap-3 lg:grid-cols-[minmax(230px,1fr)_190px_170px_170px_auto] lg:items-end">
            <div><label htmlFor="catalog-search" className="mb-1.5 block text-sm font-medium">Search products</label><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="catalog-search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Machine, brand, model or spare part" className="pl-9" /></div></div>
            <div><label className="mb-1.5 block text-sm font-medium">Category</label><Select value={searchParams.get("category") || "All"} onValueChange={(value) => updateFilter("category", value === "All" ? undefined : value)}><SelectTrigger><SelectValue placeholder="All categories" /></SelectTrigger><SelectContent><SelectItem value="All">All categories</SelectItem>{categories.map((category) => <SelectItem key={category._id} value={category.slug}>{category.name}</SelectItem>)}</SelectContent></Select></div>
            <div><label className="mb-1.5 block text-sm font-medium">Condition</label><Select value={searchParams.get("condition") || "All"} onValueChange={(value) => updateFilter("condition", value === "All" ? undefined : value)}><SelectTrigger><SelectValue placeholder="Any condition" /></SelectTrigger><SelectContent><SelectItem value="All">Any condition</SelectItem>{["New", "Refurbished", "Used", "Excellent", "Good", "Fair"].map((condition) => <SelectItem key={condition} value={condition}>{condition}</SelectItem>)}</SelectContent></Select></div>
            <div><label className="mb-1.5 block text-sm font-medium">Sort by</label><Select value={searchParams.get("sort") || (searchParams.get("q") ? "relevance" : "newest")} onValueChange={(value) => updateFilter("sort", value === "newest" ? undefined : value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{searchParams.get("q") && <SelectItem value="relevance">Most relevant</SelectItem>}<SelectItem value="newest">Recently added</SelectItem><SelectItem value="oldest">Oldest listed</SelectItem><SelectItem value="price-asc">Price: low to high</SelectItem><SelectItem value="price-desc">Price: high to low</SelectItem><SelectItem value="name-asc">Name: A to Z</SelectItem></SelectContent></Select></div>
            <Button type="submit" className="min-h-10"><Search className="mr-2 h-4 w-4" />Search</Button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <Button type="button" variant="ghost" size="sm" aria-expanded={showFilters} onClick={() => setShowFilters((shown) => !shown)}><SlidersHorizontal className="mr-2 h-4 w-4" />More filters</Button>
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}><X className="mr-1 h-4 w-4" />Clear filters</Button>
          </div>
          {showFilters && <div className="mt-3 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><label htmlFor="filter-brand" className="mb-1.5 block text-sm font-medium">Brand or manufacturer</label><Input id="filter-brand" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="e.g. Hoshizaki" /></div>
            <div><label htmlFor="filter-min" className="mb-1.5 block text-sm font-medium">Minimum price (KES)</label><Input id="filter-min" type="number" min="0" inputMode="numeric" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} /></div>
            <div><label htmlFor="filter-max" className="mb-1.5 block text-sm font-medium">Maximum price (KES)</label><Input id="filter-max" type="number" min="0" inputMode="numeric" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} /></div>
            <div><label className="mb-1.5 block text-sm font-medium">Availability</label><Select value={searchParams.get("availability") || "all"} onValueChange={(value) => updateFilter("availability", value === "all" ? undefined : value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any availability</SelectItem><SelectItem value="in-stock">In stock</SelectItem><SelectItem value="out-of-stock">Currently unavailable</SelectItem></SelectContent></Select></div>
            <div className="sm:col-span-2 lg:col-span-4"><Button type="button" size="sm" onClick={applyFilters}>Apply filters</Button></div>
          </div>}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[235px_minmax(0,1fr)] lg:gap-7">
          <CategoryNavigation variant="desktop" categories={categories} />
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"><p aria-live="polite">{loading ? "Searching catalogue…" : `Showing ${products.length} of ${result.total} products`}</p>{searchParams.get("q") && <p>Results for <strong className="font-medium text-foreground">“{searchParams.get("q")}”</strong></p>}</div>
            {loading ? <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-lg bg-muted" />)}<span className="sr-only">Loading products…</span></div> : error ? <div className="rounded-lg border border-border p-8 text-center"><p className="font-medium">The catalogue couldn’t load.</p><p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p><Button className="mt-4" onClick={() => setRetry((value) => value + 1)}>Retry</Button></div> : products.length ? <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 xl:gap-5">{products.map((product) => <ProductCard key={product._id || product.id} product={product} />)}</div>
              {result.pages > 1 && <nav aria-label="Product result pages" className="mt-8 flex items-center justify-center gap-3"><Button variant="outline" disabled={result.page <= 1} onClick={() => goToPage(result.page - 1)}>Previous</Button><span className="text-sm text-muted-foreground">Page {result.page} of {result.pages}</span><Button variant="outline" disabled={result.page >= result.pages} onClick={() => goToPage(result.page + 1)}>Next</Button></nav>}
            </> : <div className="rounded-lg border border-dashed border-border py-12 text-center"><p className="text-lg font-medium">No products match these filters.</p><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Try a different search term, clear a filter or ask Dawa about the item you need.</p><div className="mt-4 flex justify-center gap-2"><Button variant="outline" onClick={clearFilters}>Clear filters</Button><Button asChild><Link to="/contact">Ask Dawa</Link></Button></div></div>}
          </div>
        </div>
      </div>
    </main>
  );
};

export default Products;
