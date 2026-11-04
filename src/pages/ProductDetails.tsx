import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, MessageCircle, Phone } from "lucide-react";
import type { Product } from "@/components/ProductCard";
import ProductCard from "@/components/ProductCard";
import { setPageMetadata, siteUrl } from "@/lib/seo";
import { activeSalePrice, parsePrice } from "@/lib/pricing";
import { useShopping } from "@/hooks/use-shopping";
import { Heart, ShoppingCart } from "lucide-react";
import { useCurrentTime } from "@/hooks/use-current-time";

const ProductDetails = () => {
	const params = useParams();
	const [product, setProduct] = useState<Product | null>(null);
	const [loading, setLoading] = useState(true);
	const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
	const [selectedImageIndex, setSelectedImageIndex] = useState(0);
	const { addToCart, toggleWishlist, isWishlisted } = useShopping();
	const now = useCurrentTime();
	const salePrice = product ? activeSalePrice(product, now) : null;

	useEffect(() => {
		let active = true;
		const fetchProduct = async () => {
			if (!params.id) return;
			setLoading(true);
			setProduct(null);
			setRelatedProducts([]);
			setSelectedImageIndex(0);
			try {
				const data = await apiClient.getProduct(params.id);
				if (!active) return;
				setProduct(data);
				apiClient.getProducts().then((items: Product[]) => {
					if (active) setRelatedProducts(items.filter((item) => item.category === data.category && (item._id || item.id) !== (data._id || data.id)).slice(0, 4));
				}).catch((error) => console.error("Failed to fetch related products:", error));
			} catch (error) {
				console.error('Failed to fetch product:', error);
			} finally {
				if (active) setLoading(false);
			}
		};

		fetchProduct();
		return () => { active = false; };
	}, [params.id]);

	useEffect(() => {
		if (!product || !params.id) {
			if (!loading) setPageMetadata({ title: "Product unavailable | Dawa Coffee Machines", description: "This product could not be found. Browse the current Dawa Coffee Machines catalog.", path: `/product/${params.id ?? ""}`, robots: "noindex, follow" });
			return;
		}

		const description = `${product.title} from Dawa Coffee Machines in Nairobi, Kenya. ${product.category}. ${product.description}`.slice(0, 300);
		const path = `/product/${params.id}`;
		setPageMetadata({ title: `${product.title} | Dawa Coffee Machines Kenya`, description, path, image: product.image });

		const price = parsePrice(activeSalePrice(product, now) ?? product.price);
		const schema = Number.isFinite(price) && price > 0 ? {
			"@context": "https://schema.org",
			"@type": "Product",
			name: product.title,
			description: product.description,
			image: product.image,
			category: product.category,
			offers: {
				"@type": "Offer",
				url: `${siteUrl}${path}`,
				priceCurrency: "KES",
				price,
				availability: product.stock && product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
				itemCondition: `https://schema.org/${product.condition === "New" ? "NewCondition" : "UsedCondition"}`,
			},
		} : null;
		let script = document.head.querySelector<HTMLScriptElement>('script[data-page-product-schema="true"]');
		if (!script && schema) {
			script = document.createElement("script");
			script.type = "application/ld+json";
			script.dataset.pageProductSchema = "true";
			document.head.appendChild(script);
		}
		if (script) {
			if (schema) script.textContent = JSON.stringify(schema);
			else script.remove();
		}
	}, [loading, now, params.id, product]);

	// Get all images (primary + additional)
	const getAllImages = () => {
		if (!product) return [];
		const images = [product.image];
		if (product.images && product.images.length > 0) {
			images.push(...product.images);
		}
		return images;
	};

	const images = getAllImages();

	const nextImage = () => {
		setSelectedImageIndex((prev) => (prev + 1) % images.length);
	};

	const prevImage = () => {
		setSelectedImageIndex((prev) => (prev - 1 + images.length) % images.length);
	};

	if (loading) {
		return (
			<div className="max-w-3xl mx-auto py-12 px-4">
				<Card className="border-border">
					<CardContent className="p-6 space-y-4">
						<p className="text-lg">Loading product...</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	if (!product) {
		return (
			<div className="max-w-3xl mx-auto py-12 px-4">
				<Card className="border-border">
					<CardContent className="p-6 space-y-4">
						<p className="text-lg">Product not found.</p>
						<Button asChild>
							<Link to="/products">Back to Products</Link>
						</Button>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<main className="min-h-screen bg-background">
		<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
			<nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted-foreground"><Link to="/">Home</Link> <span aria-hidden="true">/</span> <Link to="/products">Products</Link> <span aria-hidden="true">/</span> {product.category}</nav>
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:gap-10">
			<div className="w-full space-y-3">
				{/* Main Image Display */}
				<div className="group relative overflow-hidden rounded-xl border border-border bg-muted/40">
					<img 
						src={images[selectedImageIndex]} 
						alt={product.title} 
						className="aspect-square w-full object-contain p-5 sm:p-8"
					/>
					
					{/* Navigation Arrows */}
					{images.length > 1 && (
						<>
							<Button
								variant="outline"
								size="icon"
								aria-label="Previous product image"
								className="absolute left-3 top-1/2 -translate-y-1/2 bg-background/95 shadow-sm"
								onClick={prevImage}
							>
								<ChevronLeft className="h-4 w-4" />
							</Button>
							<Button
								variant="outline"
								size="icon"
								aria-label="Next product image"
								className="absolute right-3 top-1/2 -translate-y-1/2 bg-background/95 shadow-sm"
								onClick={nextImage}
							>
								<ChevronRight className="h-4 w-4" />
							</Button>
						</>
					)}
					
					{/* Image Counter */}
					{images.length > 1 && (
						<div className="absolute bottom-2 right-2 bg-black/70 text-white px-2 py-1 rounded text-sm">
							{selectedImageIndex + 1} / {images.length}
						</div>
					)}
				</div>
				
				{/* Thumbnail Gallery */}
				{images.length > 1 && (
					<div className="flex gap-2 overflow-x-auto pb-2">
						{images.map((img, index) => (
							<button
								key={index}
								onClick={() => setSelectedImageIndex(index)}
								className={`flex-shrink-0 w-16 h-16 rounded border-2 overflow-hidden transition-all ${
									index === selectedImageIndex 
										? 'border-primary ring-2 ring-primary/20' 
										: 'border-border hover:border-primary/50'
								}`}
								aria-label={`Show product image ${index + 1}`}
								aria-pressed={index === selectedImageIndex}
							>
								<img 
									src={img} 
									alt={`${product.title} view ${index + 1}`}
									className="w-full h-full object-cover"
								/>
							</button>
						))}
					</div>
				)}
			</div>
			<div className="space-y-5 lg:py-2">
				<div><p className="text-sm font-medium text-primary">{product.category}</p><p className="mt-1 text-xs text-muted-foreground">Condition: {product.condition}</p></div>
				<h1 className="text-2xl font-bold leading-tight sm:text-3xl">{product.title}</h1>
				{product.price && <div><p className="text-2xl font-bold text-primary">KES {salePrice ?? product.price}</p>{salePrice && <p className="mt-1 text-sm text-muted-foreground">Regular price <span className="ml-1 line-through">KES {product.price}</span></p>}</div>}
				<p className="text-sm text-muted-foreground">{product.stock === 0 ? "Currently unavailable" : product.stock === undefined ? "Ask us to confirm availability" : `${product.stock} in stock`}</p>
				<div className="border-t border-border pt-4"><h2 className="mb-2 text-sm font-semibold">About this equipment</h2><p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{product.description}</p></div>
				<div className="flex flex-wrap gap-2 border-t border-border pt-4">
					<Button variant={isWishlisted(product._id || product.id || "") ? "secondary" : "outline"} aria-label={isWishlisted(product._id || product.id || "") ? "Remove from wishlist" : "Save to wishlist"} onClick={() => toggleWishlist(product)}><Heart className={`h-4 w-4 ${isWishlisted(product._id || product.id || "") ? "fill-current" : ""}`} /></Button>
					<Button disabled={product.stock === 0} onClick={() => addToCart(product)}><ShoppingCart className="mr-2 h-4 w-4" />Add to enquiry cart</Button>
					<Button asChild variant="outline"><a href="tel:+254114100019"><Phone className="mr-2 h-4 w-4" />Call</a></Button>
					<Button asChild variant="secondary"><a href={`https://wa.me/254114100019?text=${encodeURIComponent(`Hi, I'm interested in: ${product.title}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp</a></Button>
				</div>
				<Button asChild variant="link" className="px-0"><Link to="/products">Continue browsing</Link></Button>
			</div>
			</div>
			{relatedProducts.length > 0 && <section className="mt-12" aria-labelledby="related-products-heading"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">More to explore</p><h2 id="related-products-heading" className="mt-1 text-2xl font-bold">More in {product.category}</h2></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">{relatedProducts.map((item) => <ProductCard key={item._id || item.id} product={item} />)}</div></section>}
		</div>
		</main>
	);
};

export default ProductDetails;


