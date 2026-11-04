import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Phone, Eye, Heart, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useShopping } from "@/hooks/use-shopping";
import { activeSalePrice } from "@/lib/pricing";
import { useCurrentTime } from "@/hooks/use-current-time";

function SaleCountdown({ endsAt, now }: { endsAt?: string; now: number }) {
	if (!endsAt) return null;
	const milliseconds = Date.parse(endsAt) - now;
	if (milliseconds <= 0) return null;
	const hours = Math.floor(milliseconds / 3_600_000);
	const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
	return <span className="block text-xs font-medium text-destructive mt-1">{hours}h {minutes}m left</span>;
}

export interface Product {
  id?: string;
  _id?: string;
  title: string;
  description: string;
  price: string;
  image: string;
  images?: string[];
  category: string;
  condition: "Excellent" | "Good" | "Fair" | "New";
  featured?: boolean;
  stock?: number;
  salePrice?: string;
  promotionStartsAt?: string;
  promotionEndsAt?: string;
}

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

const ProductCard = ({ product, compact = true }: ProductCardProps) => {
  const { addToCart, toggleWishlist, isWishlisted } = useShopping();
  const now = useCurrentTime();
  const salePrice = activeSalePrice(product, now);
  const displayPrice = salePrice ?? product.price;
  const unavailable = product.stock === 0;
  const conditionColor = {
	Excellent: "text-green-800",
	Good: "text-blue-800",
	Fair: "text-amber-900",
	New: "text-foreground"
	} as const;

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden border-border bg-card transition-shadow duration-200 hover:shadow-card-hover">
      <div className="relative aspect-[1.12/1] overflow-hidden bg-muted sm:aspect-square">
        <img
          src={product.image}
          alt={product.title}
          loading="lazy"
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
        <Link to={`/product/${product._id || product.id}`} className="mb-2 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-[15px]">
          {product.title}
        </Link>
        <div className="mb-2 flex items-center gap-2">
          <Badge variant="secondary" className="max-w-[65%] truncate text-[10px] font-medium">{product.category}</Badge>
          {!compact && <Badge variant="outline" className={`text-[10px] ${conditionColor[product.condition]}`}>{product.condition}</Badge>}
        </div>
        {displayPrice && <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-base font-bold text-primary" aria-label={salePrice ? `Sale price KES ${salePrice}` : `Price KES ${displayPrice}`}>KES {displayPrice}</p>
          {salePrice && <span className="text-xs text-muted-foreground line-through">KES {product.price}</span>}
        </div>}
        {salePrice && <SaleCountdown endsAt={product.promotionEndsAt} now={now} />}
        <p className={`mt-1 text-xs ${unavailable ? "text-destructive" : "text-muted-foreground"}`}>{unavailable ? "Currently unavailable" : product.stock === undefined ? "Ask us to confirm availability" : `${product.stock} in stock`}</p>
        {!compact && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-1 pt-3">
          <Link to={`/product/${product._id || product.id}`} className="inline-flex min-h-9 items-center gap-1 rounded-md text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Eye className="h-4 w-4" /> View details
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProductCard;
