import { Skeleton } from "@/components/ui/skeleton";

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card">
      <Skeleton className="aspect-[0.88/1] w-full rounded-none sm:aspect-[0.9/1]" />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
        <div className="flex gap-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <Skeleton className="mt-1 h-3 w-2/3" />
        <Skeleton className="mt-auto h-5 w-1/2" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className = "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 xl:gap-5",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-label="Loading products" className={className}>
      {Array.from({ length: count }, (_, index) => <ProductCardSkeleton key={index} />)}
      <span className="sr-only">Loading products…</span>
    </div>
  );
}

export function ProductDetailsSkeleton() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="mb-5 flex gap-2">
          <Skeleton className="h-4 w-12" /><Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-40" />
        </div>
        <div role="status" aria-label="Loading product details" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:gap-10">
          <div className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <div className="flex gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-16 shrink-0" />)}
            </div>
          </div>
          <div className="space-y-5 lg:py-2" aria-hidden="true">
            <div className="flex gap-2"><Skeleton className="h-5 w-28" /><Skeleton className="h-5 w-16 rounded-full" /></div>
            <div className="space-y-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-4/5" /><Skeleton className="h-4 w-2/3" /></div>
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
            <div className="space-y-3 border-t border-border pt-4"><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-4/5" /></div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-4"><Skeleton className="h-10 w-10" /><Skeleton className="h-10 w-44" /><Skeleton className="h-10 w-28" /><Skeleton className="h-10 w-36" /></div>
          </div>
          <span className="sr-only">Loading product details…</span>
        </div>
      </div>
    </main>
  );
}
