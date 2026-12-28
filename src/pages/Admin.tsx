import { useMemo, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api";
import { setPageMetadata } from "@/lib/seo";
import { productCategoryPath, type Product } from "@/components/ProductCard";
import { parsePrice, productPriceLabel } from "@/lib/pricing";
import AdminCatalogSettings from "@/pages/AdminCatalogSettings";
import AdminEnquiries from "@/pages/AdminEnquiries";
import type { CatalogCategory } from "@/lib/api";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";


const UNSPLASH_ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY as string | undefined;

async function searchUnsplashFirstImage(query: string): Promise<string | null> {
	if (!UNSPLASH_ACCESS_KEY) return null;
	try {
		const url = new URL("https://api.unsplash.com/search/photos");
		url.searchParams.set("query", query);
		url.searchParams.set("per_page", "1");
		const res = await fetch(url.toString(), {
			headers: {
				Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`
			}
		});
		if (!res.ok) return null;
		const data = await res.json();
		const first = data?.results?.[0];
		const src = first?.urls?.small || first?.urls?.regular || null;
		return src ?? null;
	} catch (_) {
		return null;
	}
}

function useProductsState(enabled: boolean, status: string | undefined, page: number) {
	const [products, setProducts] = useState<Product[]>([]);
	const [pagination, setPagination] = useState({ page: 1, limit: 48, total: 0, pages: 0 });
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const fetchProducts = useCallback(async () => {
		try {
			setLoading(true);
			const data = await apiClient.getManagedProducts({ page, limit: 48, status });
			setProducts(data.items);
			setPagination(data.pagination);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Failed to fetch products');
		} finally {
			setLoading(false);
		}
	}, [page, status]);

	useEffect(() => {
		if (enabled) fetchProducts();
	}, [enabled, fetchProducts]);

	return { products, pagination, loading, error, refresh: fetchProducts };
}

const emptyDraft: Omit<Product, "id" | "_id"> = {
	title: "",
	description: "",
	price: "",
	priceAmount: null,
	image: "",
	images: [],
	category: "Coffee & Beverage",
	categoryId: "",
	brand: "",
	modelNumber: "",
	sku: "",
	specifications: {},
	compatibility: [],
	warranty: "",
	condition: "Good",
	stock: 0,
	featured: false,
	published: true,
	status: "active",
	salePrice: "",
	promotionStartsAt: "",
	promotionEndsAt: "",
};

const dateForInput = (value?: string) => {
	if (!value) return "";
	const date = new Date(value);
	if (!Number.isFinite(date.getTime())) return "";
	date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
	return date.toISOString().slice(0, 16);
};

const prepareDraft = (draft: Omit<Product, "id" | "_id">) => ({
	...draft,
	priceAmount: draft.priceAmount ?? undefined,
	promotionStartsAt: draft.salePrice?.trim() && draft.promotionStartsAt ? new Date(draft.promotionStartsAt).toISOString() : "",
	promotionEndsAt: draft.salePrice?.trim() && draft.promotionEndsAt ? new Date(draft.promotionEndsAt).toISOString() : "",
});

const validatePromotion = (draft: Omit<Product, "id" | "_id">) => {
	if (!draft.salePrice?.trim()) return true;
	const regular = draft.priceAmount ?? parsePrice(draft.price);
	const sale = parsePrice(draft.salePrice);
	const start = draft.promotionStartsAt ? Date.parse(draft.promotionStartsAt) : NaN;
	const end = draft.promotionEndsAt ? Date.parse(draft.promotionEndsAt) : NaN;
	return regular !== null && sale !== null && sale < regular && Number.isFinite(start) && Number.isFinite(end) && start < end;
};

const parseSpecifications = (text: string) => Object.fromEntries(text.split("\n").map((line) => {
	const separator = line.indexOf(":");
	return separator > 0 ? [line.slice(0, separator).trim(), line.slice(separator + 1).trim()] : ["", ""];
}).filter(([key, value]) => key && value));

const Admin = () => {
	useEffect(() => {
		setPageMetadata({ title: "Admin | Dawa Coffee Machines", description: "Dawa product administration.", path: "/admin", robots: "noindex, nofollow" });
	}, []);
	const [isAuthed, setIsAuthed] = useState<boolean>(false);
	const [archiveFilter, setArchiveFilter] = useState<"active" | "archived">("active");
	const [productPage, setProductPage] = useState(1);
	const { products, pagination, loading, error, refresh } = useProductsState(isAuthed, archiveFilter === "archived" ? "archived" : undefined, productPage);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [editing, setEditing] = useState<Product | null>(null);
	const [draft, setDraft] = useState<Omit<Product, "id" | "_id">>(emptyDraft);
	const [imgQuery, setImgQuery] = useState("");
	const [isSearching, setIsSearching] = useState(false);
	const [localFile, setLocalFile] = useState<File | null>(null);
	const [localFiles, setLocalFiles] = useState<File[]>([]);
	const [user, setUser] = useState<{ name: string; role: string } | null>(null);
	
	// Password change state
	const [showPasswordDialog, setShowPasswordDialog] = useState(false);
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [isChangingPassword, setIsChangingPassword] = useState(false);
	
	// Username change state
	const [showUsernameDialog, setShowUsernameDialog] = useState(false);
	const [newUsername, setNewUsername] = useState("");
	const [usernameCurrentPassword, setUsernameCurrentPassword] = useState("");
	const [isChangingUsername, setIsChangingUsername] = useState(false);
	const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
	const [activeSection, setActiveSection] = useState<"products" | "categories" | "homepage" | "enquiries">("products");
	const [categories, setCategories] = useState<CatalogCategory[]>([]);
	const [specificationText, setSpecificationText] = useState("");
	const [compatibilityText, setCompatibilityText] = useState("");
	const categoryOptions = useMemo(() => categories.filter((category) => category.isActive !== false).length ? categories.filter((category) => category.isActive !== false) : [
		{ _id: "legacy:coffee-beverage", name: "Coffee & Beverage", slug: "coffee-beverage", isManaged: false },
		{ _id: "legacy:baking-cooking", name: "Baking & Cooking", slug: "baking-cooking", isManaged: false },
	], [categories]);
	const selectedCategory = categoryOptions.find((category) => category.name === draft.category);
	const categorySelectValue = draft.categoryId || (selectedCategory ? selectedCategory.isManaged ? selectedCategory._id : `legacy:${selectedCategory.slug}` : `legacy:${draft.category}`);

	useEffect(() => {
		const checkAuth = async () => {
			try {
				const response = await apiClient.verifyToken();
				if (response.valid) {
					setIsAuthed(true);
					setUser(response.user);
				}
			} catch (err) {
				apiClient.logout();
			}
		};
		checkAuth();
	}, []);

	useEffect(() => {
		if (!isAuthed) return;
		apiClient.getManagedCategories().then(setCategories).catch((err) => console.error("Failed to fetch managed categories:", err));
	}, [isAuthed]);

	useEffect(() => {
		if (editing || !categories.length || categoryOptions.some((category) => category.name === draft.category)) return;
		const defaultCategory = categoryOptions.find((category) => category.isManaged && category.parent) || categoryOptions.find((category) => category.isManaged) || categoryOptions[0];
		if (defaultCategory) setDraft((current) => ({ ...current, category: defaultCategory.name, categoryId: defaultCategory.isManaged ? defaultCategory._id : "" }));
	}, [categories, categoryOptions, draft.category, editing]);

	const doLogin = async () => {
		setIsLoggingIn(true);
		try {
			const response = await apiClient.login(email, password);
			setIsAuthed(true);
			setUser(response.user);
		} catch (err) {
			alert(err instanceof Error ? err.message : "Login failed");
			setIsLoggingIn(false);
		}
	};

	const startEdit = (p: Product) => {
		setEditing(p);
		setDraft({
			title: p.title,
			description: p.description,
			price: p.price || "",
			priceAmount: p.priceAmount ?? null,
			image: p.image,
			images: p.images || [],
			category: p.categoryName || p.category,
			categoryId: typeof p.categoryId === "string" ? p.categoryId : "",
			brand: p.brand || "",
			modelNumber: p.modelNumber || "",
			sku: p.sku || "",
			specifications: p.specifications || {},
			compatibility: p.compatibility || [],
			warranty: p.warranty || "",
			condition: p.condition,
			stock: p.stock ?? 0,
			featured: p.featured ?? false,
			published: p.published !== false,
			status: p.status || "active",
			salePrice: p.salePrice || "",
			promotionStartsAt: dateForInput(p.promotionStartsAt),
			promotionEndsAt: dateForInput(p.promotionEndsAt),
		});
		setSpecificationText(Object.entries(p.specifications || {}).map(([key, value]) => `${key}: ${value}`).join("\n"));
		setCompatibilityText((p.compatibility || []).join(", "));
	};

	const saveEdit = async () => {
		if (!editing) return;
		if (!validatePromotion(draft)) { alert("Enter a sale price below the regular price and valid promotion start and end times, or clear all promotion fields."); return; }
		try {
			const payload = prepareDraft({ ...draft, specifications: parseSpecifications(specificationText), compatibility: compatibilityText.split(",").map((item) => item.trim()).filter(Boolean) });
			await apiClient.updateProduct(editing._id || editing.id, payload);
			setEditing(null);
			setDraft(emptyDraft);
			refresh();
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to update product");
		}
	};

	const addNew = async () => {
		if (!validatePromotion(draft)) { alert("Enter a sale price below the regular price and valid promotion start and end times, or clear all promotion fields."); return; }
		try {
			const payload = prepareDraft({ ...draft, specifications: parseSpecifications(specificationText), compatibility: compatibilityText.split(",").map((item) => item.trim()).filter(Boolean) });
			const response = await apiClient.createProduct(payload);
			setEditing(response.product);
			setDraft({ ...draft, priceAmount: response.product.priceAmount ?? null });
			refresh();
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to create product");
		}
	};

	const remove = async (id: string) => {
		if (!confirm("Archive this product? It will be removed from the public catalogue while its record and images are kept.")) return;
		try {
			await apiClient.deleteProduct(id);
			if (editing?.id === id) {
				setEditing(null);
			}
			refresh();
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to delete product");
		}
	};

	const restore = async (product: Product) => {
		if (!confirm(`Restore “${product.title}” to the active catalogue?`)) return;
		const id = product._id || product.id;
		if (!id) return;
		try {
			await apiClient.updateProduct(id, { status: "active", published: true });
			setArchiveFilter("active");
			setProductPage(1);
			setEditing(null);
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to restore product");
		}
	};

	const searchAndApplyImage = async () => {
		if (!editing) return;
		setIsSearching(true);
		const query = imgQuery || draft.title || editing.title;
		const url = await searchUnsplashFirstImage(query);
		if (url) {
			try {
				await apiClient.updateProduct(editing._id || editing.id, { image: url });
				setDraft((d) => ({ ...d, image: url }));
				refresh();
			} catch (err) {
				alert(err instanceof Error ? err.message : "Failed to update image");
			}
		} else {
			alert("No image found or API key missing.");
		}
		setIsSearching(false);
	};

	const onLocalFileChange = async (file: File | null) => {
		setLocalFile(file);
		if (!file) return;
		
		try {
			console.log('Uploading file:', file.name, file.type, file.size);
			const response = await apiClient.uploadImage(file);
			console.log('Upload response:', response);
			const imageUrl = apiClient.getImageUrl(response.imageId);
			console.log('Generated image URL:', imageUrl);
			setDraft((d) => ({ ...d, image: imageUrl }));
			if (editing) {
				await apiClient.updateProduct(editing._id || editing.id, { image: imageUrl });
				refresh();
			}
		} catch (err) {
			console.error('Upload error:', err);
			alert(err instanceof Error ? err.message : "Failed to upload image");
		}
	};

	const onMultipleFilesChange = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		
		const fileArray = Array.from(files);
		setLocalFiles(fileArray);
		
		try {
			console.log('Uploading multiple files:', fileArray.map(f => f.name));
			const responses = await apiClient.uploadMultipleImages(fileArray);
			console.log('Upload responses:', responses);
			const imageUrls = responses.map(response => apiClient.getImageUrl(response.imageId));
			console.log('Generated image URLs:', imageUrls);
			
			// Set first image as primary image if no primary image is set
			const updatedDraft = { 
				...draft, 
				images: [...(draft.images || []), ...imageUrls],
				image: draft.image || imageUrls[0] // Set first image as primary if no primary exists
			};
			setDraft(updatedDraft);
			
			if (editing) {
				await apiClient.updateProduct(editing._id || editing.id, updatedDraft);
				refresh();
			}
		} catch (err) {
			console.error('Upload error:', err);
			alert(err instanceof Error ? err.message : "Failed to upload images");
		}
	};

	const handlePasswordChange = async () => {
		// Validate inputs
		if (!currentPassword || !newPassword || !confirmPassword) {
			alert("All fields are required");
			return;
		}

		if (newPassword.length < 6) {
			alert("New password must be at least 6 characters long");
			return;
		}

		if (newPassword !== confirmPassword) {
			alert("New passwords do not match");
			return;
		}

		setIsChangingPassword(true);
		try {
			await apiClient.changePassword(currentPassword, newPassword);
			alert("Password changed successfully!");
			setShowPasswordDialog(false);
			setCurrentPassword("");
			setNewPassword("");
			setConfirmPassword("");
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to change password");
		} finally {
			setIsChangingPassword(false);
		}
	};

	const handleUsernameChange = async () => {
		// Validate inputs
		if (!newUsername || !usernameCurrentPassword) {
			alert("All fields are required");
			return;
		}

		if (newUsername.trim().length < 2) {
			alert("Username must be at least 2 characters long");
			return;
		}

		setIsChangingUsername(true);
		try {
			const response = await apiClient.changeUsername(newUsername.trim(), usernameCurrentPassword);
			alert("Username changed successfully!");
			setUser(response.user); // Update user state with new username
			setShowUsernameDialog(false);
			setNewUsername("");
			setUsernameCurrentPassword("");
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to change username");
		} finally {
			setIsChangingUsername(false);
		}
	};

	if (!isAuthed) {
		return (
			<div className="max-w-md mx-auto py-16 px-4">
				<Card className="border-border">
					<CardContent className="p-6 space-y-4">
						<h2 className="text-2xl font-bold">Admin Login</h2>
						<Input
							type="email"
							placeholder="Enter email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
						/>
						<Input
							type="password"
							placeholder="Enter password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
						/>
						<Button onClick={doLogin} className={isLoggingIn ? "w-full bg-destructive text-destructive-foreground" : "w-full"}>{isLoggingIn ? "please wait..." : "Login"}</Button>
						<p className="text-xs text-muted-foreground">Use admin or merchant credentials</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
			<div className="flex items-center justify-between mb-6">
				<div>
					<h1 className="text-3xl font-bold">Admin Dashboard</h1>
					<p className="text-muted-foreground">Welcome, {user?.name} ({user?.role})</p>
				</div>
				<div className="space-x-2">
					<Dialog open={showUsernameDialog} onOpenChange={setShowUsernameDialog}>
						<DialogTrigger asChild>
							<Button variant="outline">Change Username</Button>
						</DialogTrigger>
						<DialogContent className="sm:max-w-md">
							<DialogHeader>
								<DialogTitle>Change Username</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								<Input
									placeholder="New username"
									value={newUsername}
									onChange={(e) => setNewUsername(e.target.value)}
								/>
								<Input
									type="password"
									placeholder="Current password"
									value={usernameCurrentPassword}
									onChange={(e) => setUsernameCurrentPassword(e.target.value)}
								/>
								<div className="flex justify-end space-x-2">
									<Button variant="outline" onClick={() => setShowUsernameDialog(false)}>
										Cancel
									</Button>
									<Button 
										onClick={handleUsernameChange} 
										disabled={isChangingUsername}
									>
										{isChangingUsername ? "Changing..." : "Change Username"}
									</Button>
								</div>
							</div>
						</DialogContent>
					</Dialog>
					<Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
						<DialogTrigger asChild>
							<Button variant="outline">Change Password</Button>
						</DialogTrigger>
						<DialogContent className="sm:max-w-md">
							<DialogHeader>
								<DialogTitle>Change Password</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								<Input
									type="password"
									placeholder="Current password"
									value={currentPassword}
									onChange={(e) => setCurrentPassword(e.target.value)}
								/>
								<Input
									type="password"
									placeholder="New password"
									value={newPassword}
									onChange={(e) => setNewPassword(e.target.value)}
								/>
								<Input
									type="password"
									placeholder="Confirm new password"
									value={confirmPassword}
									onChange={(e) => setConfirmPassword(e.target.value)}
								/>
								<div className="flex justify-end space-x-2">
									<Button variant="outline" onClick={() => setShowPasswordDialog(false)}>
										Cancel
									</Button>
									<Button 
										onClick={handlePasswordChange} 
										disabled={isChangingPassword}
									>
										{isChangingPassword ? "Changing..." : "Change Password"}
									</Button>
								</div>
							</div>
						</DialogContent>
					</Dialog>
					<Button variant="secondary" onClick={() => { apiClient.logout(); setIsAuthed(false); setUser(null); }}>Logout</Button>
				</div>
			</div>

			<nav aria-label="Admin sections" className="mb-5 flex flex-wrap gap-2 border-b border-border pb-4">
				<Button variant={activeSection === "products" ? "default" : "outline"} onClick={() => setActiveSection("products")}>Products</Button>
				<Button variant={activeSection === "categories" ? "default" : "outline"} onClick={() => setActiveSection("categories")}>Categories</Button>
				<Button variant={activeSection === "homepage" ? "default" : "outline"} onClick={() => setActiveSection("homepage")}>Homepage</Button>
				<Button variant={activeSection === "enquiries" ? "default" : "outline"} onClick={() => setActiveSection("enquiries")}>Enquiries</Button>
			</nav>

			{activeSection === "products" ? <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
				<Card className="lg:col-span-1 border-border">
					<CardContent className="p-6 space-y-4">
						<h2 className="text-xl font-semibold">{editing ? "Edit Product" : "Add Product"}</h2>
						<Input aria-label="Product title" placeholder="Product title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
						<Textarea aria-label="Product description" placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
						<div className="grid grid-cols-2 gap-2"><Input aria-label="Brand or manufacturer" placeholder="Brand / manufacturer" value={draft.brand || ""} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} /><Input aria-label="Model number" placeholder="Model number" value={draft.modelNumber || ""} onChange={(e) => setDraft({ ...draft, modelNumber: e.target.value })} /></div>
						<div className="grid grid-cols-2 gap-2"><Input aria-label="SKU" placeholder="SKU (optional)" value={draft.sku || ""} onChange={(e) => setDraft({ ...draft, sku: e.target.value })} /><Input aria-label="Customer-facing price label" placeholder="Price label (e.g. Ask for price)" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} /></div>
						<label className="block text-sm font-medium">Numeric price in KES (optional)<Input aria-label="Numeric product price in KES" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Leave blank for a quoted price" value={draft.priceAmount ?? ""} onChange={(e) => setDraft({ ...draft, priceAmount: e.target.value === "" ? null : Number(e.target.value) })} /></label>
						<p className="-mt-3 text-xs text-muted-foreground">The display label stays as entered. Enter a numeric amount to enable price sorting and filters. Unclear legacy text remains unpriced until reviewed.</p>
						<div className="border-t pt-4 space-y-3">
							<h3 className="font-medium">Scheduled promotion (optional)</h3>
							<Input inputMode="decimal" placeholder="Sale price in KES" aria-label="Sale price in KES" value={draft.salePrice || ""} onChange={(e) => setDraft({ ...draft, salePrice: e.target.value })} />
							<label className="block text-sm">Promotion starts<input type="datetime-local" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={draft.promotionStartsAt || ""} onChange={(e) => setDraft({ ...draft, promotionStartsAt: e.target.value })} /></label>
							<label className="block text-sm">Promotion ends<input type="datetime-local" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={draft.promotionEndsAt || ""} onChange={(e) => setDraft({ ...draft, promotionEndsAt: e.target.value })} /></label>
							<p className="text-xs text-muted-foreground">The sale price must be lower than the regular price. The sale appears only between these local times.</p>
						</div>
						<Input type="number" placeholder="Amount in stock" value={draft.stock ?? 0}
							onChange={(e) => setDraft({ ...draft, stock: Number.isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value) })} />
						<Input aria-label="Compatible equipment" placeholder="Compatible equipment / models (comma separated)" value={compatibilityText} onChange={(e) => setCompatibilityText(e.target.value)} />
						<Textarea aria-label="Product specifications" placeholder="Technical specifications, one per line (e.g. Voltage: 220V)" value={specificationText} onChange={(e) => setSpecificationText(e.target.value)} />
						<Input aria-label="Warranty information" placeholder="Warranty (only if confirmed)" value={draft.warranty || ""} onChange={(e) => setDraft({ ...draft, warranty: e.target.value })} />
						<Input placeholder="Image URL" value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} />
						<label className="text-sm text-muted-foreground">Upload primary image from device</label>
						<input
							type="file"
							accept="image/*"
							onChange={(e) => onLocalFileChange(e.target.files?.[0] || null)}
						/>
						
						<div className="space-y-2">
							<label className="text-sm text-muted-foreground">Upload multiple additional images</label>
							<input
								type="file"
								accept="image/*"
								multiple
								onChange={(e) => onMultipleFilesChange(e.target.files)}
								className="w-full"
							/>
							<p className="text-xs text-muted-foreground">Hold Ctrl/Cmd to select multiple images</p>
						</div>
						
						{draft.images && draft.images.length > 0 && (
							<div className="space-y-2">
								<label className="text-sm text-muted-foreground">Additional Images ({draft.images.length})</label>
								<div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
									{draft.images.map((img, index) => (
										<div key={index} className="relative">
											<img 
												src={img} 
												alt={`Additional image ${index + 1}`}
												className="w-full h-16 object-cover rounded border"
											/>
											<button
												type="button"
												onClick={() => {
													const newImages = draft.images?.filter((_, i) => i !== index) || [];
													setDraft({ ...draft, images: newImages });
												}}
												className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 text-xs hover:bg-red-600"
											>
												×
											</button>
										</div>
									))}
								</div>
							</div>
						)}
						<Select value={categorySelectValue} onValueChange={(value) => {
							const option = categoryOptions.find((category) => category.isManaged ? category._id === value : `legacy:${category.slug}` === value);
							if (option) setDraft({ ...draft, category: option.name, categoryId: option.isManaged ? option._id : "" });
						}}>
							<SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
							<SelectContent>
								{categoryOptions.map((category) => <SelectItem key={category._id} value={category.isManaged ? category._id : `legacy:${category.slug}`}>
									{typeof category.parent === "object" && category.parent ? `${category.parent.name} / ` : ""}{category.name}{category.isActive === false ? " (archived)" : ""}
								</SelectItem>)}
							</SelectContent>
						</Select>
						<Select value={draft.condition} onValueChange={(v) => setDraft({ ...draft, condition: v as Product["condition"] })}>
							<SelectTrigger><SelectValue placeholder="Condition" /></SelectTrigger>
							<SelectContent>
								<SelectItem value="Excellent">Excellent</SelectItem>
								<SelectItem value="Good">Good</SelectItem>
								<SelectItem value="Fair">Fair</SelectItem>
								<SelectItem value="New">New</SelectItem>
								<SelectItem value="Used">Used</SelectItem>
								<SelectItem value="Refurbished">Refurbished</SelectItem>
							</SelectContent>
						</Select>
						<div className="flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(draft.featured)} onChange={(e) => setDraft({ ...draft, featured: e.target.checked })} />Feature on homepage</label><label className="flex items-center gap-2"><input type="checkbox" checked={draft.published !== false} onChange={(e) => setDraft({ ...draft, published: e.target.checked })} />Visible in catalogue</label></div>
						<div className="flex gap-2">
							{editing ? (
								<>
									<Button onClick={saveEdit}>Save Changes</Button>
									<Button variant="outline" onClick={() => { setEditing(null); setDraft(emptyDraft); }}>Cancel</Button>
								</>
							) : (
								<Button onClick={addNew}>Add Product</Button>
							)}
						</div>

						<div className="pt-2 space-y-2">
							<h3 className="font-medium">Search and Replace Image</h3>
							<Input placeholder="Search image term (e.g. espresso machine)" value={imgQuery} onChange={(e) => setImgQuery(e.target.value)} />
							<Button onClick={searchAndApplyImage} disabled={!editing || isSearching}>{isSearching ? "Searching..." : "Search & Apply"}</Button>
							{!UNSPLASH_ACCESS_KEY && (
								<p className="text-xs text-muted-foreground">Set VITE_UNSPLASH_ACCESS_KEY in .env to enable image search.</p>
							)}
						</div>
					</CardContent>
				</Card>

				<Card className="lg:col-span-2 border-border">
					<CardContent className="p-6">
						<div className="mb-4 flex flex-wrap items-end justify-between gap-3">
							<div><h2 className="text-lg font-semibold">Product records</h2><p className="text-sm text-muted-foreground">{pagination.total} {archiveFilter === "archived" ? "archived" : "active or hidden"} products</p></div>
							<label className="w-full text-sm sm:w-52">Record status<Select value={archiveFilter} onValueChange={(value) => { setArchiveFilter(value as "active" | "archived"); setProductPage(1); }}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active and hidden</SelectItem><SelectItem value="archived">Archived</SelectItem></SelectContent></Select></label>
						</div>
						{loading ? (
							<div role="status" aria-label="Loading product records" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
								{Array.from({ length: 6 }, (_, item) => <div key={item} aria-hidden="true" className="overflow-hidden rounded-lg border">
									<Skeleton className="aspect-square w-full rounded-none" />
									<div className="space-y-3 p-3"><Skeleton className="h-5 w-4/5" /><Skeleton className="h-3 w-2/3" /><Skeleton className="h-8 w-full" /><Skeleton className="h-4 w-1/2" /><div className="flex justify-between pt-2"><Skeleton className="h-8 w-14" /><Skeleton className="h-8 w-16" /><Skeleton className="h-8 w-20" /></div></div>
								</div>)}
								<span className="sr-only">Loading product records…</span>
							</div>
						) : error ? (
							<div className="text-center py-8 text-destructive">Error: {error}</div>
						) : (
							<>
							{products.length === 0 ? <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">No products in this view.</p> :
							<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
								{products.map((p) => (
									<div key={p._id || p.id} className="border rounded-lg overflow-hidden">
												<img src={p.image} alt={p.title} loading="lazy" decoding="async" className="w-full aspect-square object-contain bg-muted p-3" />
										<div className="p-3 space-y-1">
											<p className="font-semibold line-clamp-1">{p.title}</p>
										<p className="text-xs text-muted-foreground">{[p.brand, p.modelNumber].filter(Boolean).join(" · ") || p.categoryName || p.category}</p>
											<p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>
											<p className="text-sm">{productPriceLabel(p)}{p.salePrice && <span className="ml-2 text-xs text-muted-foreground">Scheduled sale: {p.salePrice}</span>}</p>
											<p className="text-xs">{p.condition} · {p.stock ?? "Availability to confirm"} stock · {p.published === false ? "Hidden" : "Published"}</p>
											<div className="flex items-center justify-between pt-2">
												<Button size="sm" onClick={() => startEdit(p)}>Edit</Button>
												{p.status === "archived" ? <Button size="sm" variant="outline" onClick={() => restore(p)}>Restore</Button> : <Button size="sm" variant="destructive" onClick={() => remove(p._id || p.id)}>Archive</Button>}
												<Button size="sm" variant="outline" asChild><Link to={productCategoryPath(p)}>Category</Link></Button>
											</div>
										</div>
									</div>
								))}
							</div>
							}
							{pagination.pages > 1 && <nav aria-label="Admin product pages" className="mt-5 flex items-center justify-center gap-3"><Button variant="outline" disabled={pagination.page <= 1} onClick={() => setProductPage((current) => Math.max(1, current - 1))}>Previous</Button><span className="text-sm text-muted-foreground">Page {pagination.page} of {pagination.pages}</span><Button variant="outline" disabled={pagination.page >= pagination.pages} onClick={() => setProductPage((current) => Math.min(pagination.pages, current + 1))}>Next</Button></nav>}
							</>
						)}
					</CardContent>
				</Card>
			</div> : activeSection === "enquiries" ? <AdminEnquiries /> : <AdminCatalogSettings view={activeSection} />}
		</div>
	);
};

export default Admin;


