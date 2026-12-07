import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Menu } from "lucide-react";
import { categoryPath } from "@/lib/categories";
import type { CatalogCategory } from "@/lib/api";

interface CategoryNavigationProps {
  categories: Array<string | CatalogCategory>;
  activeCategory?: string;
  variant?: "all" | "mobile" | "desktop";
}

const CategoryNavigation = ({ categories, activeCategory, variant = "all" }: CategoryNavigationProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const nameOf = (category: string | CatalogCategory) => typeof category === "string" ? category : category.name;

  return (
    <>
      {variant !== "desktop" && <div className="mb-4 lg:hidden">
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-4 text-left font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={isOpen}
          aria-controls="mobile-category-list"
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className="flex items-center gap-2"><Menu className="h-4 w-4" />Browse categories</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>
        {isOpen && (
          <nav id="mobile-category-list" aria-label="Product categories" className="mt-2 rounded-lg border border-border bg-card p-2 shadow-sm">
            <Link className="block rounded-md px-3 py-2 text-sm hover:bg-muted" to="/products" onClick={() => setIsOpen(false)}>All products</Link>
            {categories.map((category) => (
              <Link key={typeof category === "string" ? category : category._id} className={`block rounded-md px-3 py-2 text-sm hover:bg-muted ${activeCategory === nameOf(category) ? "font-semibold text-primary" : ""}`} to={categoryPath(category)} onClick={() => setIsOpen(false)}>{nameOf(category)}</Link>
            ))}
          </nav>
        )}
      </div>}

      {variant !== "mobile" && <aside className="hidden w-full self-start rounded-xl border border-border bg-card p-4 shadow-sm lg:block">
        <h2 className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-primary">Shop by category</h2>
        <p className="mb-3 text-sm font-medium">Equipment for your business</p>
        <nav aria-label="Product categories" className="-mx-1">
          <Link className="flex items-center justify-between rounded-md px-2 py-2.5 text-sm hover:bg-muted" to="/products">
            <span>All products</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          {categories.map((category) => (
            <Link key={typeof category === "string" ? category : category._id} className={`flex items-center justify-between rounded-md border-t border-border/70 px-2 py-2.5 text-sm hover:bg-muted ${activeCategory === nameOf(category) ? "bg-muted font-semibold text-primary" : ""}`} to={categoryPath(category)}>
              <span>{nameOf(category)}</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </nav>
      </aside>}
    </>
  );
};

export default CategoryNavigation;
