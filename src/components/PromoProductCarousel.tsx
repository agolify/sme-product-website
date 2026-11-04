import { useEffect, useState } from "react";
import type { Product } from "@/components/ProductCard";
import ProductCard from "@/components/ProductCard";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import type { UseEmblaCarouselType } from "embla-carousel-react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

type CarouselApi = UseEmblaCarouselType[1];

interface PromoProductCarouselProps {
  products: Product[];
  isPromotion?: boolean;
}

const PromoProductCarousel = ({ products, isPromotion = false }: PromoProductCarouselProps) => {
  const [api, setApi] = useState<CarouselApi>();
  const [activeSlide, setActiveSlide] = useState(0);
  const [snapCount, setSnapCount] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!api) return;
    const update = () => {
      setActiveSlide(api.selectedScrollSnap());
      setSnapCount(api.scrollSnapList().length);
    };
    update();
    api.on("select", update);
    return () => { api.off("select", update); };
  }, [api]);

  useEffect(() => {
    if (!api || interacting || reducedMotion || products.length < 2) return;
    const timer = window.setInterval(() => api.scrollNext(), 6000);
    return () => window.clearInterval(timer);
  }, [api, interacting, products.length, reducedMotion]);

  if (!products.length) return null;

  return (
    <section aria-labelledby="promo-carousel-title" className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={`mb-1 text-xs font-bold uppercase tracking-[0.14em] ${isPromotion ? "text-destructive" : "text-primary"}`}>
            {isPromotion ? "Limited-time prices" : "Explore our range"}
          </p>
          <h1 id="promo-carousel-title" className="text-xl font-bold sm:text-2xl">
            {isPromotion ? "Deals worth a closer look" : "Find the right equipment"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isPromotion ? "Current offers on selected equipment" : "Browse available equipment from Dawa"}
          </p>
        </div>
        <Button variant="link" size="sm" asChild><Link to="/products">All products <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
      </div>
      <div onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false); }}>
        <Carousel setApi={setApi} opts={{ align: "start", loop: products.length > 3 }} aria-label={isPromotion ? "Promotional products" : "Available products"}>
          <CarouselContent className="-ml-3">
            {products.map((product) => (
              <CarouselItem key={product._id || product.id} className="basis-[82%] pl-3 sm:basis-1/2 xl:basis-1/3">
                <ProductCard product={product} compact />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="left-1 z-10 h-9 w-9 border-border bg-background shadow-md" aria-label="Previous products" />
          <CarouselNext className="right-1 z-10 h-9 w-9 border-border bg-background shadow-md" aria-label="Next products" />
        </Carousel>
      </div>
      {snapCount > 1 && (
        <div className="mt-3 flex justify-center gap-1.5" aria-label={`Slide ${activeSlide + 1} of ${snapCount}`}>
          {Array.from({ length: snapCount }, (_, index) => (
            <button key={index} type="button" onClick={() => api?.scrollTo(index)} aria-label={`Go to slide ${index + 1}`} aria-current={activeSlide === index ? "true" : undefined} className={`h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeSlide === index ? "w-6 bg-primary" : "w-2 bg-muted-foreground/40 hover:bg-muted-foreground"}`} />
          ))}
        </div>
      )}
    </section>
  );
};

export default PromoProductCarousel;
