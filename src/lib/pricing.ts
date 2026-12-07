import type { Product } from "@/components/ProductCard";

const LEGACY_PRICE_PATTERN = /^(?:(?:KES|KSh)\s*)?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/i;

export function parsePrice(value: string | number | null | undefined): number | null {
	if (value === undefined || value === null || String(value).trim() === "") return null;
	const text = String(value).trim();
	if (typeof value === "string" && !LEGACY_PRICE_PATTERN.test(text)) return null;
	const amount = Number(text.replace(/^(?:KES|KSh)\s*/i, "").replace(/,/g, ""));
	return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function productPriceAmount(product: { price: string; priceAmount?: number | null }): number | null {
	return product.priceAmount == null ? parsePrice(product.price) : parsePrice(product.priceAmount);
}

export function activeSalePrice(product: Product, now = Date.now()): string | null {
	const sale = parsePrice(product.salePrice);
	const regular = productPriceAmount(product);
	const start = product.promotionStartsAt ? Date.parse(product.promotionStartsAt) : NaN;
	const end = product.promotionEndsAt ? Date.parse(product.promotionEndsAt) : NaN;
	if (sale === null || regular === null || sale >= regular || !Number.isFinite(start) || !Number.isFinite(end) || start >= end || now < start || now >= end) return null;
	return String(product.salePrice).trim();
}

export function formatKes(value: string | number): string {
	const amount = parsePrice(value);
	return amount === null ? String(value).trim() : `KES ${new Intl.NumberFormat("en-KE").format(amount)}`;
}

export function productPriceLabel(product: { price: string; priceAmount?: number | null }): string {
	const display = product.price.trim();
	if (display) {
		return parsePrice(display) === null ? display : formatKes(display);
	}
	const amount = productPriceAmount(product);
	if (amount !== null) return formatKes(amount);
	return "Contact us for current pricing";
}
