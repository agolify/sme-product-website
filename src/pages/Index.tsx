import { useEffect, useState, type FormEvent } from "react";
import ProductCard, { type Product } from "@/components/ProductCard";
import BusinessBannerCarousel from "@/components/BusinessBannerCarousel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, type CatalogCategory, type HomepageSlide } from "@/lib/api";
import { setPageMetadata } from "@/lib/seo";
import {
  Search,
  ArrowRight,
  Phone,
  ShieldCheck,
  Wrench,
  Truck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { categoryPath } from "@/lib/categories";
import { categoryBannerImage } from "@/lib/category-assets";
import { ProductGridSkeleton } from "@/components/ProductSkeletons";
import { Skeleton } from "@/components/ui/skeleton";

const Index = () => {
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [recent, setRecent] = useState<Product[]>([]);
  const [refurbished, setRefurbished] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Product[]>([]);
  const [featuredCategorySlugs, setFeaturedCategorySlugs] = useState<string[]>(
    [],
  );
  const [heroSlides, setHeroSlides] = useState<HomepageSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setPageMetadata({
      title: "Coffee Machines & Commercial Equipment in Kenya | Dawa",
      description:
        "Browse coffee machines, spare parts, commercial refrigeration and kitchen equipment in Nairobi, Kenya. Contact Dawa to confirm stock and pricing.",
      path: "/",
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      apiClient.getCategories(),
      apiClient.searchProducts({ featured: true, limit: 8 }),
      apiClient.searchProducts({ sort: "newest", limit: 8 }),
      apiClient.searchProducts({
        condition: "Refurbished",
        sort: "newest",
        limit: 4,
      }),
      apiClient.searchProducts({ onSale: true, sort: "newest", limit: 4 }),
      apiClient.getHomepageSettings(),
    ])
      .then(
        ([
          categoryResult,
          featuredResult,
          recentResult,
          refurbishedResult,
          promotionsResult,
          settingsResult,
        ]) => {
          if (!active) return;
          if (categoryResult.status === "fulfilled")
            setCategories(
              categoryResult.value.filter(
                (category) =>
                  category.isActive !== false &&
                  (category.productCount ?? 0) > 0,
              ),
            );
          if (featuredResult.status === "fulfilled")
            setFeatured(featuredResult.value.items);
          if (recentResult.status === "fulfilled")
            setRecent(recentResult.value.items);
          if (refurbishedResult.status === "fulfilled")
            setRefurbished(refurbishedResult.value.items);
          if (promotionsResult.status === "fulfilled")
            setPromotions(promotionsResult.value.items);
          if (settingsResult.status === "fulfilled") {
            setFeaturedCategorySlugs(
              settingsResult.value.featuredCategorySlugs || [],
            );
            setHeroSlides(settingsResult.value.heroSlides || []);
          }
          setLoadError(
            [featuredResult, recentResult].every(
              (result) => result.status === "rejected",
            ),
          );
        },
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
  };

  const topCategories = categories.filter((category) => !category.parent);
  const configured = featuredCategorySlugs
    .map((slug) => topCategories.find((category) => category.slug === slug))
    .filter((category): category is CatalogCategory => Boolean(category));
  const categoryCards = (
    configured.length
      ? [
          ...configured,
          ...topCategories.filter((category) => !configured.includes(category)),
        ]
      : topCategories
  ).slice(0, 8);

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1440px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        <form onSubmit={onSearch} role="search" className="mb-4 lg:hidden">
          <label htmlFor="home-search-mobile" className="sr-only">
            Search equipment, spare parts, brands or model numbers
          </label>
          <div className="flex gap-2">
            <Input
              id="home-search-mobile"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search machines, spare parts or brands"
            />
            <Button type="submit" aria-label="Search products">
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </form>

        <BusinessBannerCarousel configuredSlides={heroSlides} />

        <section
          className="mt-10 sm:mt-12"
          aria-labelledby="shop-categories-heading"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Find the right equipment
              </p>
              <h2
                id="shop-categories-heading"
                className="mt-1 text-2xl font-bold sm:text-3xl"
              >
                Shop by category
              </h2>
            </div>
            <Button variant="link" asChild>
              <Link to="/products">
                View all products
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          {categoryCards.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
              {categoryCards.map((category) => {
                const image = categoryBannerImage(
                  category.name,
                  category.bannerImage,
                );
                return (
                  <Link
                    key={category._id}
                    to={categoryPath(category)}
                    className="group relative flex min-h-36 items-end overflow-hidden rounded-lg border border-border bg-slate-800 p-4 text-white sm:min-h-44 sm:p-5"
                  >
                    {image && (
                      <img
                        src={image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                    <span
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="relative z-10">
                      <span className="block font-semibold leading-snug">
                        {category.name}
                      </span>
                      <span className="mt-1 flex items-center gap-1 text-xs text-white/80">
                        {category.productCount ?? 0} products
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-muted/50 p-5 text-sm text-muted-foreground">
              Browse the full catalogue to see currently listed categories.
            </div>
          )}
        </section>

        <section
          className="mt-10 grid gap-3 rounded-lg border border-border bg-card p-4 sm:mt-12 sm:grid-cols-3 sm:gap-5 sm:p-6"
          aria-label="Dawa customer support"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Condition shown clearly</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Each listing displays the condition information supplied for
                that item.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Wrench className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Product guidance</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Ask our team about model fit, specifications and compatible
                parts.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Confirm availability</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Stock and pricing can change. Contact Dawa before arranging a
                purchase.
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div
            aria-live="polite"
            className="mt-10 space-y-10 sm:mt-12 sm:space-y-12"
          >
            {[0, 1, 2, 3].map((section) => (
              <section key={section} aria-hidden="true">
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-36" />
                    <Skeleton className="h-7 w-52" />
                  </div>
                  <Skeleton className="h-4 w-28" />
                </div>
                <ProductGridSkeleton
                  count={4}
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5"
                />
              </section>
            ))}
            <span className="sr-only">Loading product collections…</span>
          </div>
        ) : loadError ? (
          <section className="mt-10 rounded-lg border border-border p-6 text-center">
            <h2 className="font-semibold">Product collections couldn’t load</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse the catalogue or call Dawa for current availability.
            </p>
            <Button asChild className="mt-4">
              <Link to="/products">Browse products</Link>
            </Button>
          </section>
        ) : (
          <>
            {featured.length > 0 && (
              <section
                className="mt-10 sm:mt-12"
                aria-labelledby="featured-heading"
              >
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Selected by Dawa
                    </p>
                    <h2
                      id="featured-heading"
                      className="mt-1 text-2xl font-bold"
                    >
                      Featured equipment
                    </h2>
                  </div>
                  <Button variant="link" asChild>
                    <Link to="/products">Browse the catalogue</Link>
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                  {featured.slice(0, 4).map((product) => (
                    <ProductCard
                      key={product._id || product.id}
                      product={product}
                    />
                  ))}
                </div>
              </section>
            )}

            {promotions.length > 0 && (
              <section
                className="mt-10 sm:mt-12"
                aria-labelledby="offers-heading"
              >
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Current offers
                    </p>
                    <h2 id="offers-heading" className="mt-1 text-2xl font-bold">
                      Special offers
                    </h2>
                  </div>
                  <Button variant="link" asChild>
                    <Link to="/products?onSale=true">Browse offers</Link>
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                  {promotions.map((product) => (
                    <ProductCard
                      key={product._id || product.id}
                      product={product}
                    />
                  ))}
                </div>
              </section>
            )}

            {refurbished.length > 0 && (
              <section
                className="mt-10 sm:mt-12"
                aria-labelledby="refurbished-heading"
              >
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Condition-filtered collection
                    </p>
                    <h2
                      id="refurbished-heading"
                      className="mt-1 text-2xl font-bold"
                    >
                      Refurbished equipment
                    </h2>
                  </div>
                  <Button variant="link" asChild>
                    <Link to="/products?condition=Refurbished">
                      View collection
                    </Link>
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                  {refurbished.map((product) => (
                    <ProductCard
                      key={product._id || product.id}
                      product={product}
                    />
                  ))}
                </div>
              </section>
            )}

            {recent.length > 0 && (
              <section
                className="mt-10 sm:mt-12"
                aria-labelledby="recent-heading"
              >
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Recently listed
                    </p>
                    <h2 id="recent-heading" className="mt-1 text-2xl font-bold">
                      New arrivals
                    </h2>
                  </div>
                  <Button variant="link" asChild>
                    <Link to="/products?sort=newest">See all products</Link>
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                  {recent.slice(0, 4).map((product) => (
                    <ProductCard
                      key={product._id || product.id}
                      product={product}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <section className="mt-10 flex flex-col justify-between gap-4 rounded-lg bg-[#102b49] p-5 text-white sm:mt-12 sm:flex-row sm:items-center sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-sky-200">
              Need help choosing?
            </p>
            <h2 className="mt-1 text-xl font-bold">
              Talk through your equipment needs with Dawa
            </h2>
            <p className="mt-1 text-sm text-white/80">
              Ask about price, condition, compatibility and current stock.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" asChild>
              <a href="tel:+254114100019">
                <Phone className="mr-2 h-4 w-4" />
                Call Dawa
              </a>
            </Button>
            <Button
              variant="outline"
              className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
              asChild
            >
              <Link to="/contact">Send an enquiry</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Index;
