import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ProductCard, { type Product } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api";
import { setPageMetadata } from "@/lib/seo";
import CategoryNavigation from "@/components/CategoryNavigation";

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const Category = () => {
  const { slug = "" } = useParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.getProducts().then((items: Product[]) => {
      const names = [...new Set(items.map((item) => item.category))].sort((a, b) => a.localeCompare(b));
      setCategories(names);
      const match = names.find((name) => slugify(name) === slug);
      setCategory(match ?? "");
      setProducts(match ? items.filter((item) => item.category === match) : []);
    }).catch((error) => console.error("Failed to fetch category products:", error)).finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    const name = category || "Equipment";
    setPageMetadata({
      title: `${name} in Kenya | Dawa Coffee Machines`,
      description: `Browse ${name.toLowerCase()} available from Dawa Coffee Machines in Nairobi, Kenya. Contact us to confirm current stock, pricing and delivery options.`,
      path: `/category/${slug}`,
      robots: category ? "index, follow" : "noindex, follow",
    });
  }, [category, slug]);

  return (
    <main className="min-h-[60vh] bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <CategoryNavigation variant="mobile" categories={categories} activeCategory={category} />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-7">
          <CategoryNavigation variant="desktop" categories={categories} activeCategory={category} />
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
              <Link to="/">Home</Link> <span aria-hidden="true">/</span> <Link to="/products">Products</Link> <span aria-hidden="true">/</span> {category || "Category"}
            </nav>
            <h1 className="text-2xl font-bold sm:text-3xl">{category || "Product category"} in Kenya</h1>
            <p className="mb-6 mt-2 max-w-3xl text-sm text-muted-foreground">Explore {category || "equipment"} from Dawa Coffee Machines in Nairobi. Contact us to confirm current availability, pricing and support for your business.</p>
            {loading ? (
              <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-xl bg-muted" />)}<span className="sr-only">Loading products…</span></div>
            ) : !category ? (
              <div className="rounded-xl border border-border p-6"><p>This category is unavailable.</p><Button asChild className="mt-4"><Link to="/products">Browse all products</Link></Button></div>
            ) : products.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 xl:gap-5">{products.map((product) => <ProductCard key={product._id || product.id} product={product} />)}</div>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-8 text-sm text-muted-foreground">No products are currently listed in this category. <Link to="/contact" className="underline underline-offset-4">Contact us</Link> to ask about availability.</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default Category;
