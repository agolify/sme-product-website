import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
  const [loadedImage, setLoadedImage] = useState<string | null>(null);

  useEffect(() => { setActiveSlide((current) => Math.min(current, slides.length - 1)); }, [slides.length]);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const slide = slides[activeSlide];
  const imageLoaded = loadedImage === slide.image;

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
    <Link to={slide.href} aria-label={slide.title + ". " + (slide.action || "Browse products")} className="relative block aspect-[16/9] overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring">
      {!imageLoaded && <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-muted" />}
      <img
        key={slide.image}
        src={slide.image}
        alt=""
        loading={activeSlide === 0 ? "eager" : "lazy"}
        fetchPriority={activeSlide === 0 ? "high" : "auto"}
        decoding="async"
        onLoad={() => setLoadedImage(slide.image)}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-200 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
      />
    </Link>
  </section>;
};

export default BusinessBannerCarousel;
