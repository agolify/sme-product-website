import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Product } from "@/components/ProductCard";
import { ShoppingContext, type CartItem, type ShoppingValue } from "@/store/shopping-context";

const WISHLIST_KEY = "dawa.shopping.wishlist.v1";
const CART_KEY = "dawa.shopping.cart.v1";

function readStorage<T>(key: string, fallback: T): T {
	try {
		const stored = localStorage.getItem(key);
		return stored ? JSON.parse(stored) as T : fallback;
	} catch {
		return fallback;
	}
}

const idOf = (product: Product) => product._id || product.id || "";

export function ShoppingProvider({ children }: { children: ReactNode }) {
	const [wishlist, setWishlist] = useState<Product[]>(() => readStorage(WISHLIST_KEY, []));
	const [cart, setCart] = useState<CartItem[]>(() => readStorage(CART_KEY, []));
	useEffect(() => { localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist)); }, [wishlist]);
	useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }, [cart]);

	const value = useMemo<ShoppingValue>(() => ({
		wishlist,
		cart,
		addToCart: (product) => setCart((items) => {
			const id = idOf(product);
			if (!id) return items;
			const existing = items.find((item) => idOf(item.product) === id);
			return existing
				? items.map((item) => idOf(item.product) === id ? { product, quantity: Math.min(item.quantity + 1, product.stock ?? 99) } : item)
				: [...items, { product, quantity: 1 }];
		}),
		toggleWishlist: (product) => setWishlist((items) => items.some((item) => idOf(item) === idOf(product)) ? items.filter((item) => idOf(item) !== idOf(product)) : [...items, product]),
		isWishlisted: (id) => wishlist.some((item) => idOf(item) === id),
		setQuantity: (id, quantity) => setCart((items) => items.map((item) => idOf(item.product) === id ? { ...item, quantity: Math.max(1, Math.min(quantity, item.product.stock ?? 99)) } : item)),
		removeFromCart: (id) => setCart((items) => items.filter((item) => idOf(item.product) !== id)),
		clearCart: () => setCart([]),
	}), [cart, wishlist]);

	return <ShoppingContext.Provider value={value}>{children}</ShoppingContext.Provider>;
}

