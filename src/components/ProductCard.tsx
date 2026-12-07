import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Phone, Eye, Heart, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useShopping } from "@/hooks/use-shopping";
import { activeSalePrice, formatKes, productPriceLabel } from "@/lib/pricing";
import { useCurrentTime } from "@/hooks/use-current-time";
import type { CatalogProduct } from "@/lib/api";

function SaleCountdown({ endsAt, now }: { endsAt?: string; now: number }) {
	if (!endsAt) return null;
	const milliseconds = Date.parse(endsAt) - now;
	if (milliseconds <= 0) return null;
	const hours = Math.floor(milliseconds / 3_600_000);
	const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
	return <span className="block text-xs font-medium text-destructive mt-1">{hours}h {minutes}m left</span>;
}

export type Product = CatalogProduct;

export const productPath = (product: Product) => `/product/${product.slug || product._id || product.id}`;
export const productCategoryPath = (product: Product) => product.categorySlug
  ? product.categoryParentSlug ? `/categories/${product.categoryParentSlug}/${product.categorySlug}` : `/categories/${product.categorySlug}`
  : `/categories/${product.category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

const ProductCard = ({ product, compact = true }: ProductCardProps) => {
  const { addToCart, toggleWishlist, isWishlisted } = useShopping();
  const now = useCurrentTime();
  const salePrice = activeSalePrice(product, now);
  const displayPrice = salePrice ?? productPriceLabel(product);
  const unavailable = product.stock === 0;
  const conditionColor = {
	Excellent: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
	Good: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
	Fair: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
	New: "border-primary/30 bg-primary/10 text-primary",
	Used: "border-stone-500/30 bg-stone-500/10 text-stone-700 dark:text-stone-300",
	Refurbished: "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
	} as const;

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden border-border bg-card transition-shadow duration-200 hover:shadow-card-hover">
      <div className="relative aspect-[1.12/1] overflow-hidden bg-muted sm:aspect-square">
        <img
          src={product.image}
          alt={product.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {salePrice && <Badge variant="destructive" className="absolute left-2 top-2 shadow-sm">Sale</Badge>}
        <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-background/90 p-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <Button variant="secondary" size="icon" className="h-9 w-9 shadow-sm" aria-label={isWishlisted(product._id || product.id || "") ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`} onClick={() => toggleWishlist(product)}>
            <Heart className={`h-4 w-4 ${isWishlisted(product._id || product.id || "") ? "fill-current" : ""}`} />
          </Button>
          <Button variant="secondary" size="icon" className="h-9 w-9 shadow-sm" disabled={unavailable} aria-label={`Add ${product.title} to enquiry cart`} onClick={() => addToCart(product)}>
            <ShoppingCart className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="icon" className="h-9 w-9 shadow-sm" aria-label={`Call about ${product.title}`} asChild><a href="tel:+254114100019"><Phone className="h-4 w-4" /></a></Button>
          <Button variant="secondary" size="icon" className="h-9 w-9 shadow-sm" aria-label={`WhatsApp about ${product.title}`} asChild><a href={`https://wa.me/254114100019?text=${encodeURIComponent(`Hi, I'm interested in: ${product.title}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" /></a></Button>
        </div>
      </div>
      <CardContent className="flex flex-1 flex-col p-3 sm:p-4">
        <Link to={productPath(product)} className="mb-2 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-[15px]">
          {product.title}
        </Link>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Link to={productCategoryPath(product)} className="max-w-[65%] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Badge variant="secondary" className="max-w-full truncate text-[10px] font-medium">{product.categoryName || product.category}</Badge></Link>
          <Badge variant="outline" className={`text-[10px] ${conditionColor[product.condition]}`}>{product.condition}</Badge>
        </div>
        {(product.brand || product.modelNumber) && <p className="mb-1 truncate text-xs text-muted-foreground">{[product.brand, product.modelNumber].filter(Boolean).join(" · ")}</p>}
        {displayPrice && <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-base font-bold text-primary" aria-label={salePrice ? `Sale price ${formatKes(salePrice)}` : `Price ${productPriceLabel(product)}`}>{salePrice ? formatKes(salePrice) : productPriceLabel(product)}</p>
          {salePrice && <span className="text-xs text-muted-foreground line-through">{productPriceLabel(product)}</span>}
        </div>}
        {salePrice && <SaleCountdown endsAt={product.promotionEndsAt} now={now} />}
        <p className={`mt-1 text-xs ${unavailable ? "text-destructive" : "text-muted-foreground"}`}>{unavailable ? "Currently unavailable" : product.stock === undefined ? "Ask us to confirm availability" : `${product.stock} in stock`}</p>
        {!compact && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-3">
          <Link to={productPath(product)} className="inline-flex min-h-9 items-center gap-1 rounded-md text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Eye className="h-4 w-4" /> View details
          </Link>
          <a href={`https://wa.me/254114100019?text=${encodeURIComponent(`Hi, I'm interested in: ${product.title}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded-md px-1 text-xs font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MessageCircle className="h-4 w-4" />Ask Dawa</a>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProductCard;
