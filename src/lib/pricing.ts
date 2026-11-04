import type { Product } from "@/components/ProductCard";

export function parsePrice(value: string | number | undefined): number | null {
	if (value === undefined || value === null || String(value).trim() === "") return null;
	const amount = Number(String(value).replace(/[^0-9.]/g, ""));
	return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function activeSalePrice(product: Product, now = Date.now()): string | null {
	const sale = parsePrice(product.salePrice);
	const regular = parsePrice(product.price);
	const start = product.promotionStartsAt ? Date.parse(product.promotionStartsAt) : NaN;
	const end = product.promotionEndsAt ? Date.parse(product.promotionEndsAt) : NaN;
	if (sale === null || regular === null || sale >= regular || !Number.isFinite(start) || !Number.isFinite(end) || start >= end || now < start || now >= end) return null;
	return String(product.salePrice).trim();
}

export function formatKes(value: string): string {
	const amount = parsePrice(value);
	return amount === null ? `KES ${value}` : `KES ${new Intl.NumberFormat("en-KE").format(amount)}`;
}
