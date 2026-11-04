import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ProductCard from "@/components/ProductCard";
import { useShopping } from "@/hooks/use-shopping";
import { setPageMetadata } from "@/lib/seo";

export default function Wishlist() {
	const { wishlist } = useShopping();
	useEffect(() => setPageMetadata({ title: "Your wishlist | Dawa Coffee Machines", description: "Equipment saved in this browser.", path: "/wishlist", robots: "noindex, follow" }), []);
	return <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
		<p className="text-sm text-muted-foreground">Saved in this browser</p><h1 className="text-3xl font-bold mb-6">Your wishlist</h1>
		{wishlist.length ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">{wishlist.map((product) => <ProductCard key={product._id || product.id} product={product} />)}</div> : <section className="py-12 text-center border rounded-lg"><h2 className="text-xl font-semibold mb-2">No saved products yet</h2><p className="text-muted-foreground mb-5">Use the heart button to keep equipment here while you browse.</p><Button asChild><Link to="/products">Browse products</Link></Button></section>}
	</main>;
}
