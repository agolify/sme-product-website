import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, MessageCircle, Phone, Heart, ShoppingCart } from "lucide-react";
import type { Product } from "@/components/ProductCard";
import ProductCard, { productPath, productCategoryPath } from "@/components/ProductCard";
import { setPageMetadata, siteUrl } from "@/lib/seo";
import { activeSalePrice, formatKes, parsePrice, productPriceAmount, productPriceLabel } from "@/lib/pricing";
import { useShopping } from "@/hooks/use-shopping";
import { useCurrentTime } from "@/hooks/use-current-time";

const PHONE = "+254114100019";
const conditionTone: Record<Product["condition"], string> = {
  New: "border-primary/30 bg-primary/10 text-primary",
  Refurbished: "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  Used: "border-stone-500/30 bg-stone-500/10 text-stone-700 dark:text-stone-300",
  Excellent: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  Good: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Fair: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
};

const ProductDetails = () => {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const { addToCart, toggleWishlist, isWishlisted } = useShopping();
  const now = useCurrentTime();
  const salePrice = product ? activeSalePrice(product, now) : null;

  useEffect(() => {
    let active = true;
    const fetchProduct = async () => {
      if (!id) return;
      setLoading(true); setProduct(null); setRelatedProducts([]); setSelectedImageIndex(0);
      try {
        const data = await apiClient.getProduct(id) as Product;
        if (!active) return;
        setProduct(data);
        apiClient.searchProducts({ category: data.categoryId || data.category, limit: 5, sort: "newest" }).then((response) => {
          if (active) setRelatedProducts(response.items.filter((item) => (item._id || item.id) !== (data._id || data.id)).slice(0, 4));
        }).catch((error) => console.error("Failed to fetch related products:", error));
      } catch (error) {
        console.error("Failed to fetch product:", error);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProduct();
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!product || !id) {
      if (!loading) setPageMetadata({ title: "Product unavailable | Dawa Coffee Machines", description: "This product could not be found. Browse the current Dawa Coffee Machines catalogue.", path: `/product/${id ?? ""}`, robots: "noindex, follow" });
      return;
    }
    const path = productPath(product);
    const categoryName = product.categoryName || product.category;
    const description = `${product.title} from Dawa Coffee Machines in Nairobi, Kenya. ${categoryName}. ${product.description}`.slice(0, 300);
    setPageMetadata({ title: `${product.title} | Dawa Coffee Machines Kenya`, description, path, image: product.image });
    const activePrice = activeSalePrice(product, now);
    const amount = activePrice ? parsePrice(activePrice) : productPriceAmount(product);
    const offer: Record<string, unknown> = { "@type": "Offer", url: `${siteUrl}${path}`, priceCurrency: "KES", price: amount };
    if (typeof product.stock === "number") offer.availability = product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
    if (product.condition) offer.itemCondition = `https://schema.org/${product.condition === "New" ? "NewCondition" : product.condition === "Refurbished" ? "RefurbishedCondition" : "UsedCondition"}`;
    const additionalProperties = [
      ...Object.entries(product.specifications || {}).map(([name, value]) => ({ "@type": "PropertyValue", name, value: String(value) })),
      ...(product.compatibility?.length ? [{ "@type": "PropertyValue", name: "Compatible equipment", value: product.compatibility.join(", ") }] : []),
    ];
    const schema = Number.isFinite(amount) && amount !== null && amount > 0 ? {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      description: product.description,
      image: [product.image, ...(product.images || [])],
      category: categoryName,
      ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
      ...(product.modelNumber ? { model: product.modelNumber } : {}),
      ...(product.sku ? { sku: product.sku } : {}),
      ...(additionalProperties.length ? { additionalProperty: additionalProperties } : {}),
      offers: offer,
    } : null;
    let script = document.head.querySelector<HTMLScriptElement>('script[data-page-product-schema="true"]');
    if (!script && schema) {
      script = document.createElement("script"); script.type = "application/ld+json"; script.dataset.pageProductSchema = "true"; document.head.appendChild(script);
    }
    if (script) { if (schema) script.textContent = JSON.stringify(schema); else script.remove(); }
  }, [loading, now, id, product]);

  const images = product ? [...new Set([product.image, ...(product.images || [])].filter(Boolean))] : [];
  const productId = product?._id || product?.id || "";
  const whatsAppHref = `https://wa.me/${PHONE.replace("+", "")}?text=${encodeURIComponent(`Hi, I'm interested in: ${product?.title || "this product"}${product?.modelNumber ? ` (${product.modelNumber})` : ""}`)}`;

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-12"><Card><CardContent className="p-6"><p role="status">Loading product details…</p></CardContent></Card></div>;
  if (!product) return <div className="mx-auto max-w-3xl px-4 py-12"><Card><CardContent className="space-y-4 p-6"><p className="text-lg">Product not found or no longer available.</p><Button asChild><Link to="/products">Browse current products</Link></Button></CardContent></Card></div>;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted-foreground"><Link to="/" className="hover:text-primary">Home</Link><span aria-hidden="true"> / </span><Link to="/products" className="hover:text-primary">Products</Link><span aria-hidden="true"> / </span><Link to={productCategoryPath(product)} className="hover:text-primary">{product.categoryName || product.category}</Link><span aria-hidden="true"> / </span><span>{product.title}</span></nav>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:gap-10">
          <div className="space-y-3">
            <div className="group relative overflow-hidden rounded-lg border border-border bg-muted/40">
              <img src={images[selectedImageIndex] || "/placeholder.svg"} alt={`${product.title}${selectedImageIndex ? `, view ${selectedImageIndex + 1}` : ""}`} fetchPriority="high" decoding="async" className="aspect-square w-full object-contain p-5 sm:p-8" />
              {images.length > 1 && <>
                <Button variant="outline" size="icon" aria-label="Previous product image" className="absolute left-3 top-1/2 -translate-y-1/2 bg-background/95 shadow-sm" onClick={() => setSelectedImageIndex((current) => (current - 1 + images.length) % images.length)}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="outline" size="icon" aria-label="Next product image" className="absolute right-3 top-1/2 -translate-y-1/2 bg-background/95 shadow-sm" onClick={() => setSelectedImageIndex((current) => (current + 1) % images.length)}><ChevronRight className="h-4 w-4" /></Button>
                <div className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-sm text-white">{selectedImageIndex + 1} / {images.length}</div>
              </>}
            </div>
            {images.length > 1 && <div className="flex gap-2 overflow-x-auto pb-2">{images.map((image, index) => <button key={`${image}-${index}`} type="button" onClick={() => setSelectedImageIndex(index)} className={`h-16 w-16 shrink-0 overflow-hidden rounded border-2 ${index === selectedImageIndex ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/50"}`} aria-label={`Show product image ${index + 1}`} aria-pressed={index === selectedImageIndex}><img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /></button>)}</div>}
          </div>

          <div className="space-y-5 lg:py-2">
            <div className="flex flex-wrap items-center gap-2"><Link to={productCategoryPath(product)} className="text-sm font-medium text-primary hover:underline">{product.categoryName || product.category}</Link><Badge variant="outline" className={conditionTone[product.condition]}>{product.condition}</Badge></div>
            <div><h1 className="text-2xl font-bold leading-tight sm:text-3xl">{product.title}</h1>{(product.brand || product.modelNumber) && <p className="mt-2 text-sm text-muted-foreground">{[product.brand, product.modelNumber && `Model ${product.modelNumber}`].filter(Boolean).join(" · ")}</p>}</div>
            {product.sku && <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>}
            {productPriceAmount(product) !== null || product.price.trim() || salePrice ? <div><p className="text-2xl font-bold text-primary">{salePrice ? formatKes(salePrice) : productPriceLabel(product)}</p>{salePrice && <p className="mt-1 text-sm text-muted-foreground">Regular price <span className="ml-1 line-through">{productPriceLabel(product)}</span></p>}</div> : <p className="font-semibold text-primary">{productPriceLabel(product)}</p>}
            <p className={`text-sm ${product.stock === 0 ? "text-destructive" : "text-muted-foreground"}`}>{product.stock === 0 ? "Currently unavailable — contact Dawa to confirm" : product.stock === undefined ? "Contact Dawa to confirm availability" : product.stock === 1 ? "1 available — please confirm before visiting" : `${product.stock} available — please confirm before visiting`}</p>
            <div className="border-t border-border pt-4"><h2 className="mb-2 text-sm font-semibold">About this equipment</h2><p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{product.description}</p></div>

            {product.specifications && Object.keys(product.specifications).length > 0 && <section className="border-t border-border pt-4" aria-labelledby="specification-heading"><h2 id="specification-heading" className="mb-3 text-sm font-semibold">Technical specifications</h2><dl className="divide-y divide-border rounded-md border border-border">{Object.entries(product.specifications).filter(([, value]) => value !== "" && value !== null && value !== undefined).map(([key, value]) => <div key={key} className="grid grid-cols-2 gap-3 px-3 py-2 text-sm"><dt className="text-muted-foreground">{key}</dt><dd className="break-words text-right font-medium">{String(value)}</dd></div>)}</dl></section>}
            {product.compatibility?.length ? <section className="border-t border-border pt-4"><h2 className="mb-2 text-sm font-semibold">Compatibility</h2><ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">{product.compatibility.map((item) => <li key={item}>{item}</li>)}</ul></section> : null}
            {product.warranty && <section className="border-t border-border pt-4"><h2 className="mb-1 text-sm font-semibold">Warranty</h2><p className="text-sm text-muted-foreground">{product.warranty}</p></section>}

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant={isWishlisted(productId) ? "secondary" : "outline"} aria-label={isWishlisted(productId) ? "Remove from wishlist" : "Save to wishlist"} onClick={() => toggleWishlist(product)}><Heart className={`h-4 w-4 ${isWishlisted(productId) ? "fill-current" : ""}`} /></Button>
              <Button disabled={product.stock === 0} onClick={() => addToCart(product)}><ShoppingCart className="mr-2 h-4 w-4" />Add to enquiry list</Button>
              <Button asChild variant="outline"><a href={`tel:${PHONE}`}><Phone className="mr-2 h-4 w-4" />Call Dawa</a></Button>
              <Button asChild variant="secondary"><a href={whatsAppHref} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp enquiry</a></Button>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">Prices and availability can change. Contact Dawa to confirm current details before purchase.</p>
          </div>
        </div>
        {relatedProducts.length > 0 && <section className="mt-12" aria-labelledby="related-products-heading"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">More to explore</p><h2 id="related-products-heading" className="mt-1 text-2xl font-bold">More in {product.categoryName || product.category}</h2></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">{relatedProducts.map((item) => <ProductCard key={item._id || item.id} product={item} />)}</div></section>}
      </div>
    </main>
  );
};

export default ProductDetails;
