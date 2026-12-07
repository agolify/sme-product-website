import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2, MessageCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useShopping } from "@/hooks/use-shopping";
import { activeSalePrice, formatKes, parsePrice, productPriceAmount, productPriceLabel } from "@/lib/pricing";
import { apiClient } from "@/lib/api";
import { productPath } from "@/components/ProductCard";
import { setPageMetadata } from "@/lib/seo";
import { useCurrentTime } from "@/hooks/use-current-time";

const productId = (product: { id?: string; _id?: string }) => product._id || product.id || "";
const newIdempotencyKey = () => globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));

export default function Cart() {
  const { cart, setQuantity, removeFromCart, clearCart } = useShopping();
  const now = useCurrentTime();
  const [contact, setContact] = useState({ name: "", email: "", phone: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedInquiry, setSavedInquiry] = useState<{ id: string } | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  const updateContact = (changes: Partial<typeof contact>) => {
    setContact((current) => ({ ...current, ...changes }));
    setIdempotencyKey(newIdempotencyKey());
    setError("");
  };

  useEffect(() => setPageMetadata({ title: "Your enquiry cart | Dawa Coffee Machines", description: "Review equipment and send Dawa a saved product enquiry.", path: "/cart", robots: "noindex, follow" }), []);
  useEffect(() => {
    setSavedInquiry(null);
    setIdempotencyKey(newIdempotencyKey());
  }, [cart]);

  const pricesKnown = cart.every(({ product }) => productPriceAmount(product) !== null);
  const total = useMemo(() => cart.reduce((sum, item) => {
    const sale = activeSalePrice(item.product, now);
    const unit = sale ? parsePrice(sale) : productPriceAmount(item.product);
    return sum + (unit ?? 0) * item.quantity;
  }, 0), [cart, now]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cart.length || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await apiClient.createEnquiry({
        name: contact.name,
        email: contact.email || undefined,
        phone: contact.phone || undefined,
        message: contact.message,
        subject: "Product enquiry",
        source: "cart",
        items: cart.map(({ product, quantity }) => ({ productId: productId(product), quantity })),
      }, idempotencyKey);
      setSavedInquiry({ id: response.enquiry.id });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Your enquiry could not be saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = [
    "Hello Dawa, I have submitted product enquiry " + (savedInquiry?.id || "") + ".",
    "My name: " + contact.name,
    "My contact: " + (contact.phone || contact.email),
    ...cart.map(({ product, quantity }) => {
      const sale = activeSalePrice(product, now);
      const unit = sale ? parsePrice(sale) : productPriceAmount(product);
      const price = unit === null ? "Price to confirm: " + productPriceLabel(product) : formatKes(unit) + " each";
      return product.title + " × " + quantity + " — " + price + "\n" + window.location.origin + productPath(product);
    }),
    pricesKnown ? "Displayed subtotal: " + formatKes(total) : "Some prices need confirmation.",
    "Please confirm current availability and final terms. This is an enquiry, not a confirmed order.",
  ].join("\n");
  const whatsappHref = "https://wa.me/254114100019?text=" + encodeURIComponent(whatsappMessage);

  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <div className="mb-6 flex items-end justify-between gap-4">
      <div><p className="text-sm text-muted-foreground">Your selection</p><h1 className="text-3xl font-bold">Enquiry cart</h1></div>
      {cart.length > 0 && !savedInquiry && <Button variant="ghost" disabled={submitting} onClick={clearCart}>Clear cart</Button>}
    </div>
    {cart.length === 0 ? <Card><CardContent className="py-12 text-center"><h2 className="mb-2 text-xl font-semibold">Your cart is empty</h2><p className="mb-5 text-muted-foreground">Add equipment to prepare an enquiry for Dawa.</p><Button asChild><Link to="/products">Browse products</Link></Button></CardContent></Card> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-3">
        {cart.map(({ product, quantity }) => {
          const id = productId(product);
          const sale = activeSalePrice(product, now);
          const amount = sale ? parsePrice(sale) : productPriceAmount(product);
          const unavailable = product.stock === 0;
          return <Card key={id}><CardContent className="flex gap-4 p-4">
            <Link to={productPath(product)} className="h-20 w-20 shrink-0 overflow-hidden rounded bg-muted sm:h-24 sm:w-24"><img src={product.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" /></Link>
            <div className="min-w-0 flex-1">
              <Link className="font-semibold hover:underline" to={productPath(product)}>{product.title}</Link>
              <p className="mt-1">{amount === null ? productPriceLabel(product) : formatKes(amount)} {sale && <span className="ml-2 text-sm text-muted-foreground line-through">{productPriceLabel(product)}</span>}</p>
              <p className={"mt-1 text-xs " + (unavailable ? "text-destructive" : "text-muted-foreground")}>{unavailable ? "Currently unavailable; Dawa must confirm" : product.stock === undefined ? "Availability to be confirmed" : product.stock + " in stock (not reserved)"}</p>
              <div className="mt-3 flex items-center gap-2">
                <Button variant="outline" size="icon" aria-label={"Decrease quantity of " + product.title} disabled={submitting || quantity <= 1} onClick={() => setQuantity(id, quantity - 1)}><Minus className="h-4 w-4" /></Button>
                <span aria-live="polite" className="min-w-6 text-center">{quantity}</span>
                <Button variant="outline" size="icon" aria-label={"Increase quantity of " + product.title} disabled={submitting || (product.stock !== undefined && quantity >= product.stock)} onClick={() => setQuantity(id, quantity + 1)}><Plus className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" className="ml-auto" disabled={submitting} onClick={() => removeFromCart(id)}><Trash2 className="mr-1 h-4 w-4" />Remove</Button>
              </div>
            </div>
          </CardContent></Card>;
        })}
      </div>

      <Card className="lg:sticky lg:top-24"><CardContent className="space-y-4 p-5">
        <h2 className="text-lg font-semibold">Enquiry summary</h2>
        <div className="flex justify-between border-b py-3"><span>Displayed subtotal</span><strong>{pricesKnown ? formatKes(total) : "Price confirmation needed"}</strong></div>
        <p className="text-xs text-muted-foreground">Prices and stock are not reserved. Dawa will confirm availability, delivery, and final terms.</p>
        {savedInquiry ? <div className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
          <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="h-5 w-5 text-primary" />Enquiry saved</p>
          <p className="text-sm text-muted-foreground">Reference {savedInquiry.id}. Your selection and contact details are in Dawa’s enquiry inbox.</p>
          <Button asChild className="w-full" size="lg"><a href={whatsappHref} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Continue on WhatsApp</a></Button>
        </div> : <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-sm font-medium" htmlFor="cart-name">Your name<Input id="cart-name" autoComplete="name" required maxLength={120} disabled={submitting} value={contact.name} onChange={(event) => updateContact({ name: event.target.value })} /></label>
          <label className="block text-sm font-medium" htmlFor="cart-email">Email<Input id="cart-email" type="email" autoComplete="email" required={!contact.phone.trim()} maxLength={254} disabled={submitting} value={contact.email} onChange={(event) => updateContact({ email: event.target.value })} /></label>
          <label className="block text-sm font-medium" htmlFor="cart-phone">Phone<Input id="cart-phone" type="tel" autoComplete="tel" required={!contact.email.trim()} maxLength={40} disabled={submitting} value={contact.phone} onChange={(event) => updateContact({ phone: event.target.value })} /></label>
          <label className="block text-sm font-medium" htmlFor="cart-message">Message (optional)<Textarea id="cart-message" rows={3} maxLength={6000} disabled={submitting} value={contact.message} onChange={(event) => updateContact({ message: event.target.value })} /></label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={submitting} className="w-full" size="lg">{submitting ? "Saving enquiry…" : "Save enquiry"}</Button>
          <p className="text-xs leading-5 text-muted-foreground">Submitting saves your message and selected products so Dawa can follow up. Closed enquiries are removed after 90 days. WhatsApp opens after the enquiry is saved.</p>
        </form>}
      </CardContent></Card>
    </div>}
  </main>;
}
