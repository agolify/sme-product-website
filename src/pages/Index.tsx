import { useEffect, useState } from "react";
import ProductCard, { type Product } from "@/components/ProductCard";
import CategoryNavigation from "@/components/CategoryNavigation";
import PromoProductCarousel from "@/components/PromoProductCarousel";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api";
import { Link } from "react-router-dom";
import { setPageMetadata } from "@/lib/seo";
import { activeSalePrice } from "@/lib/pricing";
import { useCurrentTime } from "@/hooks/use-current-time";
import BusinessBannerCarousel from "@/components/BusinessBannerCarousel";

const Index = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const now = useCurrentTime();

  useEffect(() => {
    setPageMetadata({
      title: "Coffee Machines & Commercial Equipment in Kenya | Dawa",
      description: "Shop tested coffee machines, genuine spare parts and commercial catering equipment in Nairobi, Kenya. Contact Dawa for current stock and expert support.",
      path: "/",
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    apiClient.getProducts().then((data) => {
      if (active) setProducts(data);
    }).catch((error) => {
      console.error("Failed to fetch products:", error);
      if (active) setLoadError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [retry]);

  const categories = [...new Set(products.map((product) => product.category))].sort((a, b) => a.localeCompare(b));
  const saleProducts = products.filter((product) => activeSalePrice(product, now) !== null);
  const carouselProducts = saleProducts.length ? saleProducts : products.filter((product) => product.featured);
  const featuredProducts = products.filter((product) => product.featured && !carouselProducts.includes(product)).slice(0, 4);

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6">
          <CategoryNavigation categories={categories} />
          <div className="min-w-0">
            {loading ? (
              <section aria-live="polite" className="min-h-[380px] animate-pulse rounded-xl border border-border bg-muted p-6">
                <div className="h-5 w-40 rounded bg-background" /><div className="mt-3 h-8 w-72 max-w-full rounded bg-background" /><div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="h-64 rounded-lg bg-background" /><div className="hidden h-64 rounded-lg bg-background sm:block" /><div className="hidden h-64 rounded-lg bg-background sm:block" /></div>
                <span className="sr-only">Loading products…</span>
              </section>
            ) : loadError ? (
              <section className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-border bg-card p-6 text-center">
                <h1 className="text-xl font-semibold">Products couldn’t load</h1>
                <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
                <Button className="mt-4" onClick={() => setRetry((value) => value + 1)}>Try again</Button>
              </section>
            ) : carouselProducts.length ? (
              <PromoProductCarousel products={carouselProducts} isPromotion={saleProducts.length > 0} />
            ) : (
              <BusinessBannerCarousel />
            )}
          </div>
        </div>

        {featuredProducts.length > 0 && (
          <section className="mt-10 sm:mt-14" aria-labelledby="featured-products">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Selected for you</p><h2 id="featured-products" className="mt-1 text-2xl font-bold">Featured equipment</h2></div>
              <Button variant="link" asChild><Link to="/products">Browse all products</Link></Button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {featuredProducts.map((product) => <ProductCard key={product._id || product.id} product={product} />)}
            </div>
          </section>
        )}

        <section className="mt-10 grid gap-4 rounded-xl bg-muted p-5 sm:mt-14 sm:grid-cols-3 sm:p-7" aria-label="Shopping with Dawa">
          <div><p className="font-semibold">Tested equipment</p><p className="mt-1 text-sm text-muted-foreground">Every item is checked before it is listed.</p></div>
          <div><p className="font-semibold">Expert support</p><p className="mt-1 text-sm text-muted-foreground">Get help choosing equipment for your business.</p></div>
          <div><p className="font-semibold">Talk to our team</p><p className="mt-1 text-sm text-muted-foreground"><a className="text-primary underline underline-offset-4" href="tel:+254114100019">Call Dawa</a> or message us on WhatsApp.</p></div>
        </section>
      </div>
    </main>
  );
};

export default Index;
