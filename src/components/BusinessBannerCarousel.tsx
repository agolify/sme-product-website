import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HomepageSlide } from "@/lib/api";

const fallbackSlides: HomepageSlide[] = [
  { image: "/hero/hero1.jfif", eyebrow: "Coffee equipment", title: "Commercial Coffee Machines", description: "Brew more. Serve better.", action: "Browse coffee equipment", href: "/products", enabled: true, sortOrder: 0 },
  { image: "/hero/hero2.jfif", eyebrow: "Commercial equipment", title: "Commercial Kitchen & Refrigeration Equipment", description: "Keep your business running smoothly.", action: "Browse kitchen equipment", href: "/products", enabled: true, sortOrder: 1 },
  { image: "/hero/hero3.jfif", eyebrow: "Refurbished equipment", title: "Refurbished Equipment", description: "Smarter investment for your business.", action: "Browse refurbished products", href: "/products?condition=Refurbished", enabled: true, sortOrder: 2 },
];

const BusinessBannerCarousel = ({ configuredSlides = [] }: { configuredSlides?: HomepageSlide[] }) => {
  const enabledSlides = configuredSlides.filter((slide) => slide.enabled).sort((a, b) => a.sortOrder - b.sortOrder);
  const slides = enabledSlides.length ? enabledSlides : fallbackSlides;
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => { setActiveSlide((current) => Math.min(current, slides.length - 1)); }, [slides.length]);
  useEffect(() => {
    if (paused || reducedMotion || slides.length < 2) return;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, slides.length]);

  const showPrevious = () => setActiveSlide((current) => (current - 1 + slides.length) % slides.length);
  const showNext = () => setActiveSlide((current) => (current + 1) % slides.length);
  const slide = slides[activeSlide];

  return <section
    role="region"
    aria-roledescription="carousel"
    aria-label="Dawa Coffee Machines featured equipment"
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
    className="overflow-hidden rounded-lg border border-border bg-card shadow-sm"
  >
    <h1 className="sr-only">{slide.title}</h1>
    <p className="sr-only">{slide.description}</p>
    <Link to={slide.href} aria-label={slide.title + ". " + (slide.action || "Browse products")} className="block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring">
      <img
        key={slide.image}
        src={slide.image}
        alt=""
        loading={activeSlide === 0 ? "eager" : "lazy"}
        fetchPriority={activeSlide === 0 ? "high" : "auto"}
        decoding="async"
        className="block h-auto w-full object-contain"
      />
    </Link>
    {slides.length > 1 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-2 sm:px-4">
      <Button variant="outline" size="sm" onClick={showPrevious} aria-label="Previous homepage banner"><ChevronLeft className="mr-1 h-4 w-4" />Previous</Button>
      <div className="flex items-center gap-2" role="group" aria-label="Choose homepage banner">
        {slides.map((item, index) => <button
          key={item._id || item.image + "-" + index}
          type="button"
          onClick={() => setActiveSlide(index)}
          aria-label={"Show banner " + (index + 1) + ": " + item.title}
          aria-current={activeSlide === index ? "true" : undefined}
          className={"h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (activeSlide === index ? "w-7 bg-primary" : "w-2.5 bg-muted-foreground/40 hover:bg-muted-foreground")}
        />)}
      </div>
      <Button variant="outline" size="sm" onClick={showNext} aria-label="Next homepage banner">Next<ChevronRight className="ml-1 h-4 w-4" /></Button>
    </div>}
  </section>;
};

export default BusinessBannerCarousel;
