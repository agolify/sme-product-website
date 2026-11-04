import { createContext } from "react";
import type { Product } from "@/components/ProductCard";

export type CartItem = { product: Product; quantity: number };
export type ShoppingValue = {
	wishlist: Product[];
	cart: CartItem[];
	addToCart: (product: Product) => void;
	toggleWishlist: (product: Product) => void;
	isWishlisted: (id: string) => boolean;
	setQuantity: (id: string, quantity: number) => void;
	removeFromCart: (id: string) => void;
	clearCart: () => void;
};

export const ShoppingContext = createContext<ShoppingValue | null>(null);
