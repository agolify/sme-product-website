import { useContext } from "react";
import { ShoppingContext } from "@/store/shopping-context";

export function useShopping() {
	const context = useContext(ShoppingContext);
	if (!context) throw new Error("useShopping must be used within ShoppingProvider");
	return context;
}
