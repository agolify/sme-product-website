import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const slides = [
  {
    image: "/banner-design1.jfif",
    eyebrow: "Equipment for your business",
    title: "Build your coffee business with the right equipment.",
    description: "Explore tested coffee machines, genuine parts and commercial kitchen equipment from Dawa.",
    action: "Explore equipment",
    href: "/products",
  },
  {
    image: "/banner-design2.jfif",
    eyebrow: "More than coffee machines",
    title: "From espresso machines to complete kitchen setups.",
    description: "Find the equipment your café, restaurant or food business needs in one place.",
    action: "Browse categories",
    href: "/products",
  },
  {
    image: "/banner-design3.jfif",
    eyebrow: "Here to help you choose",
    title: "Good equipment. Practical advice. Ongoing support.",
    description: "Talk with the Dawa team about availability, spare parts and the right fit for your business.",
    action: "Contact Dawa",
    href: "/contact",
  },
];

const BusinessBannerCarousel = () => {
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

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  const showPrevious = () => setActiveSlide((current) => (current - 1 + slides.length) % slides.length);
  const showNext = () => setActiveSlide((current) => (current + 1) % slides.length);
  const slide = slides[activeSlide];

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="About Dawa Coffee Machines"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      className="relative isolate flex min-h-[330px] overflow-hidden rounded-xl border border-border bg-[#101b2a] text-white shadow-sm sm:min-h-[380px] lg:min-h-[420px]"
    >
      {slides.map((item, index) => (
        <img
          key={item.image}
          src={item.image}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 -z-20 h-full w-full object-cover object-[64%_center] transition-opacity duration-700 motion-reduce:transition-none ${index === activeSlide ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#101b2a]/95 via-[#101b2a]/80 to-[#101b2a]/25" aria-hidden="true" />

      <div className="flex w-full max-w-2xl flex-col items-start justify-center px-6 py-10 sm:px-10 lg:px-14">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">{slide.eyebrow}</p>
        <h1 className="max-w-xl text-3xl font-bold leading-tight sm:text-4xl lg:text-[2.75rem]">{slide.title}</h1>
        <p className="mt-4 max-w-lg text-sm leading-6 text-white/80 sm:text-base">{slide.description}</p>
        <Button asChild className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700">
          <Link to={slide.href}>{slide.action}<ArrowRight className="ml-2 h-4 w-4" /></Link>
        </Button>
      </div>

      <Button variant="secondary" size="icon" onClick={showPrevious} aria-label="Previous banner" className="absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-background/90 shadow-md">
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <Button variant="secondary" size="icon" onClick={showNext} aria-label="Next banner" className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-background/90 shadow-md">
        <ChevronRight className="h-5 w-5" />
      </Button>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2" aria-label={`Banner ${activeSlide + 1} of ${slides.length}`}>
        {slides.map((item, index) => (
          <button
            key={item.image}
            type="button"
            onClick={() => setActiveSlide(index)}
            aria-label={`Show banner ${index + 1}`}
            aria-current={activeSlide === index ? "true" : undefined}
            className={`h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${activeSlide === index ? "w-7 bg-emerald-400" : "w-2.5 bg-white/60 hover:bg-white"}`}
          />
        ))}
      </div>

    </section>
  );
};

export default BusinessBannerCarousel;
