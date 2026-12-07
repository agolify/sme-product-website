import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, Menu, MessageCircle, Phone, Search, ShoppingCart, X, Heart } from "lucide-react";
import logo from "@/assets/coffee-machines.png";
import { useShopping } from "@/hooks/use-shopping";
import { apiClient, type CatalogCategory } from "@/lib/api";
import { categoryPath } from "@/lib/categories";

const PHONE = "+254114100019";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { wishlist, cart } = useShopping();

  useEffect(() => {
    let active = true;
    apiClient.getCategories().then((items) => { if (active) setCategories(items.filter((item) => item.isActive !== false && (item.productCount ?? 0) > 0)); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setCategoriesOpen(false);
  }, [location.pathname, location.search]);

  const topCategories = useMemo(() => categories.filter((category) => !category.parent), [categories]);
  const childrenOf = (parent: CatalogCategory) => categories.filter((category) => {
    const parentId = typeof category.parent === "string" ? category.parent : category.parent?._id;
    return parentId === parent._id;
  });

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
    setSearch("");
  };

  const navLinkClass = (path: string) => `rounded px-2 py-2 text-sm font-medium transition-colors ${location.pathname === path ? "text-primary" : "text-foreground/80 hover:text-primary"}`;

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/90">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[68px] items-center gap-3 lg:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Dawa Coffee Machines home">
            <img src={logo} alt="Dawa Coffee Machines" className="h-10 w-auto object-contain sm:h-12" />
            <span className="hidden text-xs font-semibold leading-tight text-muted-foreground xl:block">Commercial equipment<br />for Kenyan businesses</span>
          </Link>

          <form onSubmit={submitSearch} role="search" className="hidden min-w-0 flex-1 lg:block">
            <label className="sr-only" htmlFor="site-search">Search equipment, brands or model numbers</label>
            <div className="relative mx-auto max-w-2xl">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="site-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search machines, spare parts, brands or model numbers" className="h-11 pl-10 pr-24" />
              <Button type="submit" size="sm" className="absolute right-1 top-1 h-9">Search</Button>
            </div>
          </form>

          <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
            <a href={`tel:${PHONE}`} className="inline-flex items-center gap-1.5 rounded px-2 py-2 text-sm font-medium hover:text-primary"><Phone className="h-4 w-4" /><span>Call Dawa</span></a>
            <a href={`https://wa.me/${PHONE.replace("+", "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"><MessageCircle className="h-4 w-4" /><span>WhatsApp</span></a>
            <Link to="/wishlist" aria-label={`Saved items, ${wishlist.length}`} className="inline-flex items-center gap-1.5 px-2 py-2 text-sm hover:text-primary"><Heart className="h-4 w-4" /><span className="sr-only">Saved</span><span>{wishlist.length}</span></Link>
            <Link to="/cart" aria-label={`Enquiry list, ${cart.length}`} className="inline-flex items-center gap-1.5 px-2 py-2 text-sm hover:text-primary"><ShoppingCart className="h-4 w-4" /><span>Enquiry</span><span className="rounded-full bg-muted px-1.5 text-xs">{cart.length}</span></Link>
          </div>

          <div className="ml-auto flex items-center gap-1 lg:hidden">
            <Button variant="ghost" size="icon" asChild aria-label={`Saved items, ${wishlist.length}`}><Link to="/wishlist"><Heart className="h-5 w-5" /></Link></Button>
            <Button variant="ghost" size="icon" asChild aria-label={`Enquiry list, ${cart.length}`}><Link to="/cart"><ShoppingCart className="h-5 w-5" /></Link></Button>
            <Button variant="outline" size="icon" aria-expanded={isOpen} aria-label={isOpen ? "Close menu" : "Open menu"} onClick={() => setIsOpen((open) => !open)}>{isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</Button>
          </div>
        </div>

        <nav aria-label="Main navigation" className="hidden items-center gap-5 border-t border-border/70 py-2 lg:flex">
          <Link to="/" className={navLinkClass("/")}>Home</Link>
          <div className="relative">
            <button type="button" className={`${navLinkClass("/products")} inline-flex items-center gap-1`} aria-expanded={categoriesOpen} onClick={() => setCategoriesOpen((open) => !open)}>
              Shop equipment <ChevronDown className={`h-4 w-4 transition-transform ${categoriesOpen ? "rotate-180" : ""}`} />
            </button>
            {categoriesOpen && <div className="absolute left-0 top-full z-50 mt-2 w-[min(850px,90vw)] rounded-lg border border-border bg-background p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-border pb-3"><div><p className="text-sm font-semibold">Browse equipment</p><p className="text-xs text-muted-foreground">Find the right category for your business</p></div><Link to="/products" className="text-sm font-medium text-primary hover:underline">All products</Link></div>
              {topCategories.length ? <div className="grid grid-cols-2 gap-x-8 gap-y-5 md:grid-cols-3">{topCategories.map((category) => <div key={category._id}>
                <Link to={categoryPath(category)} className="font-semibold hover:text-primary">{category.name}</Link>
                <ul className="mt-2 space-y-1.5">{childrenOf(category).map((child) => <li key={child._id}><Link to={categoryPath(child)} className="text-sm text-muted-foreground hover:text-primary">{child.name}</Link></li>)}</ul>
              </div>)}</div> : <div className="flex flex-wrap gap-3">{categories.map((category) => <Link key={category._id} to={categoryPath(category)} className="rounded-md border border-border px-3 py-2 text-sm hover:border-primary hover:text-primary">{category.name}</Link>)}</div>}
            </div>}
          </div>
          <Link to="/products" className={navLinkClass("/products")}>All products</Link>
          <Link to="/about" className={navLinkClass("/about")}>About Dawa</Link>
          <Link to="/contact" className={navLinkClass("/contact")}>Contact</Link>
        </nav>

        {isOpen && <div className="border-t border-border py-3 lg:hidden">
          <form onSubmit={submitSearch} role="search" className="mb-3">
            <label className="sr-only" htmlFor="mobile-site-search">Search products</label>
            <div className="flex gap-2"><Input id="mobile-site-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search equipment or parts" /><Button type="submit" aria-label="Search"><Search className="h-4 w-4" /></Button></div>
          </form>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <Link to="/" className="rounded-md px-3 py-2 text-sm hover:bg-muted">Home</Link>
            <Link to="/products" className="rounded-md px-3 py-2 text-sm hover:bg-muted">All products</Link>
            <Link to="/about" className="rounded-md px-3 py-2 text-sm hover:bg-muted">About Dawa</Link>
            <Link to="/contact" className="rounded-md px-3 py-2 text-sm hover:bg-muted">Contact</Link>
          </div>
          <div className="mt-3 border-t border-border pt-3">
            <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Equipment categories</p>
            {topCategories.map((category) => <div key={category._id} className="rounded-md px-3 py-2"><Link to={categoryPath(category)} className="font-semibold hover:text-primary">{category.name}</Link>{childrenOf(category).length > 0 && <ul className="mt-1 space-y-1 border-l border-border pl-3">{childrenOf(category).map((child) => <li key={child._id}><Link to={categoryPath(child)} className="block py-1 text-sm text-muted-foreground hover:text-primary">{child.name}</Link></li>)}</ul>}</div>)}
          </div>
          <div className="mt-3 flex gap-2 border-t border-border pt-3">
            <Button variant="outline" className="flex-1" asChild><a href={`tel:${PHONE}`}><Phone className="mr-2 h-4 w-4" />Call</a></Button>
            <Button className="flex-1" asChild><a href={`https://wa.me/${PHONE.replace("+", "")}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp</a></Button>
          </div>
        </div>}
      </div>
    </header>
  );
};

export default Navbar;
