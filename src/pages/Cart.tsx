import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useShopping } from "@/hooks/use-shopping";
import { activeSalePrice, formatKes, parsePrice } from "@/lib/pricing";
import { setPageMetadata, siteUrl } from "@/lib/seo";
import { useCurrentTime } from "@/hooks/use-current-time";

const productId = (product: { id?: string; _id?: string }) => product._id || product.id || "";

export default function Cart() {
	const { cart, setQuantity, removeFromCart, clearCart } = useShopping();
	const now = useCurrentTime();
	useEffect(() => setPageMetadata({ title: "Your enquiry cart | Dawa Coffee Machines", description: "Review equipment you want to ask Dawa about.", path: "/cart", robots: "noindex, follow" }), []);
	const pricesKnown = cart.every(({ product }) => parsePrice(activeSalePrice(product, now) ?? product.price) !== null);
	const total = useMemo(() => cart.reduce((sum, item) => {
		const unit = activeSalePrice(item.product, now) ?? item.product.price;
		return sum + (parsePrice(unit) ?? 0) * item.quantity;
	}, 0), [cart, now]);
	const message = [
		"Hi Dawa, I would like to enquire about these items:",
		...cart.map(({ product, quantity }) => {
			const id = productId(product);
			const price = activeSalePrice(product, now) ?? product.price;
			const unitPrice = parsePrice(price) === null ? `Price to confirm: ${price}` : `${formatKes(price)} each`;
			return `• ${product.title} × ${quantity} — ${unitPrice}\n  ${siteUrl}/product/${encodeURIComponent(id)}`;
		}),
		pricesKnown ? `Displayed subtotal: KES ${new Intl.NumberFormat("en-KE").format(total)}` : "Displayed subtotal: some prices need confirmation",
		"Please confirm current availability and final price. This is an enquiry, not a confirmed order.",
	].join("\n");
	const whatsappHref = `https://wa.me/254114100019?text=${encodeURIComponent(message)}`;

	return <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
		<div className="flex items-end justify-between gap-4 mb-6"><div><p className="text-sm text-muted-foreground">Your selection</p><h1 className="text-3xl font-bold">Enquiry cart</h1></div>{cart.length > 0 && <Button variant="ghost" onClick={clearCart}>Clear cart</Button>}</div>
		{cart.length === 0 ? <Card><CardContent className="py-12 text-center"><h2 className="text-xl font-semibold mb-2">Your cart is empty</h2><p className="text-muted-foreground mb-5">Add equipment to prepare one WhatsApp enquiry.</p><Button asChild><Link to="/products">Browse products</Link></Button></CardContent></Card> : <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
		<div className="space-y-3">{cart.map(({ product, quantity }) => { const id = productId(product); const sale = activeSalePrice(product, now); const price = sale ?? product.price; const unavailable = product.stock === 0; return <Card key={id}><CardContent className="p-4 flex gap-4">
				<img src={product.image} alt="" className="w-20 h-20 sm:w-24 sm:h-24 object-cover rounded" />
				<div className="min-w-0 flex-1"><Link className="font-semibold hover:underline" to={`/product/${id}`}>{product.title}</Link><p className="mt-1">{parsePrice(price) === null ? `Price to confirm: ${price}` : formatKes(price)} {sale && <span className="ml-2 text-sm text-muted-foreground line-through">{formatKes(product.price)}</span>}</p><p className={`text-xs mt-1 ${unavailable ? "text-destructive" : "text-muted-foreground"}`}>{unavailable ? "Currently unavailable; Dawa must confirm" : product.stock === undefined ? "Availability to be confirmed" : `${product.stock} in stock (not reserved)`}</p>
					<div className="flex items-center gap-2 mt-3"><Button variant="outline" size="icon" aria-label={`Decrease quantity of ${product.title}`} disabled={quantity <= 1} onClick={() => setQuantity(id, quantity - 1)}><Minus className="h-4 w-4" /></Button><span aria-live="polite" className="min-w-6 text-center">{quantity}</span><Button variant="outline" size="icon" aria-label={`Increase quantity of ${product.title}`} disabled={product.stock !== undefined && quantity >= product.stock} onClick={() => setQuantity(id, quantity + 1)}><Plus className="h-4 w-4" /></Button><Button variant="ghost" size="sm" className="ml-auto" onClick={() => removeFromCart(id)}><Trash2 className="h-4 w-4 mr-1" />Remove</Button></div>
				</div></CardContent></Card>; })}</div>
			<Card className="lg:sticky lg:top-24"><CardContent className="p-5"><h2 className="font-semibold text-lg">Enquiry summary</h2><div className="flex justify-between py-4 border-b"><span>Displayed subtotal</span><strong>{pricesKnown ? `KES ${new Intl.NumberFormat("en-KE").format(total)}` : "Price confirmation needed"}</strong></div><p className="text-xs text-muted-foreground my-4">Prices and stock are not reserved. Dawa will confirm availability, delivery, and final terms in WhatsApp.</p><Button asChild className="w-full" size="lg"><a href={whatsappHref} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4 mr-2" />Send enquiry on WhatsApp</a></Button></CardContent></Card>
		</div>}
	</main>;
}
