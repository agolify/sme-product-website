const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://api.dawacoffeemachienesandaccessories.com/api";

export interface CatalogCategory {
  _id: string;
  name: string;
  slug: string;
  previousSlugs?: string[];
  parent?:
    | { _id: string; name: string; slug: string; previousSlugs?: string[] }
    | string
    | null;
  description?: string;
  bannerImage?: string;
  sortOrder?: number;
  isActive?: boolean;
  isManaged?: boolean;
  productCount?: number;
  legacyNames?: string[];
  seoTitle?: string;
  seoDescription?: string;
}

export type ProductCondition =
  | "Excellent"
  | "Good"
  | "Fair"
  | "New"
  | "Used"
  | "Refurbished";

export interface CatalogProduct {
  id?: string;
  _id?: string;
  title: string;
  description: string;
  price: string;
  priceAmount?: number | null;
  image: string;
  images?: string[];
  category: string;
  categoryId?: string | null;
  categoryName?: string;
  categorySlug?: string;
  categoryParentSlug?: string;
  brand?: string;
  modelNumber?: string;
  sku?: string;
  slug?: string;
  specifications?: Record<string, string | number | boolean>;
  compatibility?: string[];
  warranty?: string;
  published?: boolean;
  status?: "active" | "archived";
  condition: ProductCondition;
  featured?: boolean;
  stock?: number;
  salePrice?: string;
  promotionStartsAt?: string;
  promotionEndsAt?: string;
}

export interface ProductPage<T = CatalogProduct> {
  items: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export type EnquiryStatus = "new" | "contacted" | "quoted" | "closed";

export interface TeamMember {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "merchant";
}

export interface EnquiryItem {
  productId?: string | null;
  title: string;
  slug?: string;
  sku?: string;
  quantity: number;
  priceDisplay?: string;
  priceAmount?: number | null;
}

export interface EnquiryRecord {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  subject?: string;
  message: string;
  source: "contact" | "cart";
  items: EnquiryItem[];
  status: EnquiryStatus;
  assignedTo?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  followUpAt?: string | null;
  activities: Array<{
    kind: string;
    detail: string;
    createdAt: string;
    actor?: { name: string } | null;
  }>;
  notificationStatus: "pending" | "sent" | "failed";
  notificationError?: string;
  createdAt: string;
  closedAt?: string | null;
}

export interface HomepageSlide {
  _id?: string;
  image: string;
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  href: string;
  enabled: boolean;
  sortOrder: number;
}

export interface HomepageSettings {
  key: string;
  heroSlides: HomepageSlide[];
  featuredCategorySlugs: string[];
}

class ApiClient {
  private baseURL: string;
  private token: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    this.token = localStorage.getItem("auth_token");
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem("auth_token", token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem("auth_token");
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const config: RequestInit = {
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      ...options,
    };

    if (this.token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${this.token}`,
      };
    }

    const response = await fetch(url, config);

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: "Network error" }));
      throw new Error(error.message || "Request failed");
    }

    return response.json();
  }

  // Auth endpoints
  async login(email: string, password: string) {
    const response = await this.request<{
      message: string;
      token: string;
      user: { id: string; email: string; name: string; role: string };
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    this.setToken(response.token);
    return response;
  }

  async getCurrentUser() {
    return this.request<{
      user: { id: string; email: string; name: string; role: string };
    }>("/auth/me");
  }

  async verifyToken() {
    return this.request<{
      valid: boolean;
      user: {
        _id: string;
        email: string;
        name: string;
        role: "admin" | "merchant";
      };
    }>("/auth/verify");
  }

  async getManagedUsers() {
    return this.request<TeamMember[]>("/auth/manage/users");
  }

  logout() {
    this.clearToken();
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request<{ message: string }>("/auth/change-password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async changeUsername(newName: string, currentPassword: string) {
    return this.request<{
      message: string;
      user: { id: string; email: string; name: string; role: string };
    }>("/auth/change-username", {
      method: "PUT",
      body: JSON.stringify({ newName, currentPassword }),
    });
  }

  // Product endpoints
  async getProducts(params?: {
    category?: string;
    condition?: string;
    featured?: boolean;
  }) {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.append("category", params.category);
    if (params?.condition) searchParams.append("condition", params.condition);
    if (params?.featured !== undefined)
      searchParams.append("featured", String(params.featured));

    const query = searchParams.toString();
    return this.request<CatalogProduct[]>(
      "/products" + (query ? "?" + query : ""),
    );
  }

  async searchProducts(
    params: {
      q?: string;
      category?: string;
      condition?: string;
      brand?: string;
      availability?: string;
      onSale?: boolean;
      minPrice?: number | string;
      maxPrice?: number | string;
      sort?: string;
      page?: number;
      limit?: number;
      featured?: boolean;
    } = {},
  ) {
    const searchParams = new URLSearchParams();
    Object.entries({ page: 1, limit: 24, ...params }).forEach(
      ([key, value]) => {
        if (value !== undefined && value !== "" && value !== false)
          searchParams.set(key, String(value));
        else if (value === false && key === "featured")
          searchParams.set(key, "false");
      },
    );
    return this.request<ProductPage>(`/products?${searchParams.toString()}`);
  }

  async getManagedProducts(
    params: {
      page?: number;
      limit?: number;
      status?: string;
      published?: boolean;
    } = {},
  ) {
    const query = new URLSearchParams({
      page: String(params.page || 1),
      limit: String(params.limit || 48),
    });
    if (params.status) query.set("status", params.status);
    if (params.published !== undefined)
      query.set("published", String(params.published));
    return this.request<ProductPage>(
      `/products/manage/list?${query.toString()}`,
    );
  }

  async getProduct(id: string) {
    return this.request<CatalogProduct>("/products/" + encodeURIComponent(id));
  }

  async createProduct(productData: {
    title: string;
    description: string;
    price: string;
    priceAmount?: number | null;
    image: string;
    images?: string[];
    category: string;
    categoryId?: string;
    brand?: string;
    modelNumber?: string;
    sku?: string;
    specifications?: Record<string, string | number | boolean>;
    compatibility?: string[];
    warranty?: string;
    condition: string;
    stock?: number;
    featured?: boolean;
    published?: boolean;
    salePrice?: string;
    promotionStartsAt?: string;
    promotionEndsAt?: string;
  }) {
    return this.request<{ message: string; product: CatalogProduct }>(
      "/products",
      {
        method: "POST",
        body: JSON.stringify(productData),
      },
    );
  }

  async updateProduct(
    id: string,
    productData: Partial<{
      title: string;
      description: string;
      price: string;
      priceAmount: number | null;
      image: string;
      images: string[];
      category: string;
      categoryId: string | null;
      brand: string;
      modelNumber: string;
      sku: string;
      specifications: Record<string, string | number | boolean>;
      compatibility: string[];
      warranty: string;
      condition: string;
      stock: number;
      featured: boolean;
      published: boolean;
      status: "active" | "archived";
      salePrice: string;
      promotionStartsAt: string;
      promotionEndsAt: string;
    }>,
  ) {
    return this.request<{ message: string; product: CatalogProduct }>(
      "/products/" + encodeURIComponent(id),
      {
        method: "PUT",
        body: JSON.stringify(productData),
      },
    );
  }

  async deleteProduct(id: string) {
    return this.request<{ message: string }>(`/products/${id}`, {
      method: "DELETE",
    });
  }

  async getCategories() {
    return this.request<CatalogCategory[]>("/categories");
  }

  async getManagedCategories() {
    return this.request<CatalogCategory[]>("/categories/manage/list");
  }

  async createCategory(category: Partial<CatalogCategory>) {
    return this.request<{ message: string; category: CatalogCategory }>(
      "/categories",
      {
        method: "POST",
        body: JSON.stringify(category),
      },
    );
  }

  async updateCategory(id: string, category: Partial<CatalogCategory>) {
    return this.request<{ message: string; category: CatalogCategory }>(
      `/categories/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(category),
      },
    );
  }

  async archiveCategory(id: string) {
    return this.request<{ message: string }>(`/categories/${id}`, {
      method: "DELETE",
    });
  }

  async getHomepageSettings() {
    return this.request<HomepageSettings>("/site-settings/homepage");
  }

  async sendContactMessage(message: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) {
    return this.request<{ message: string }>("/contact", {
      method: "POST",
      body: JSON.stringify(message),
    });
  }

  async createEnquiry(
    enquiry: {
      name: string;
      email?: string;
      phone?: string;
      subject?: string;
      message?: string;
      source: "contact" | "cart";
      items?: Array<{ productId: string; quantity: number }>;
    },
    idempotencyKey: string,
  ) {
    return this.request<{
      message: string;
      enquiry: { id: string; status: EnquiryStatus; submittedAt: string };
    }>("/enquiries", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ ...enquiry, idempotencyKey }),
    });
  }

  async getManagedEnquiries(
    params: {
      status?: EnquiryStatus;
      assignedTo?: string;
      due?: "overdue" | "upcoming";
      page?: number;
      limit?: number;
    } = {},
  ) {
    const query = new URLSearchParams({
      page: String(params.page || 1),
      limit: String(params.limit || 25),
    });
    if (params.status) query.set("status", params.status);
    if (params.assignedTo !== undefined)
      query.set("assignedTo", params.assignedTo);
    if (params.due) query.set("due", params.due);
    return this.request<ProductPage<EnquiryRecord>>(
      `/enquiries/manage?${query.toString()}`,
    );
  }

  async getManagedEnquiry(id: string) {
    return this.request<EnquiryRecord>(
      `/enquiries/manage/${encodeURIComponent(id)}`,
    );
  }

  async updateEnquiry(
    id: string,
    update: {
      status?: EnquiryStatus;
      assignedTo?: string | null;
      followUpAt?: string | null;
    },
  ) {
    return this.request<{ message: string; enquiry: EnquiryRecord }>(
      `/enquiries/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(update),
      },
    );
  }

  async addEnquiryNote(id: string, note: string) {
    return this.request<{
      message: string;
      activities: EnquiryRecord["activities"];
    }>(`/enquiries/${encodeURIComponent(id)}/notes`, {
      method: "POST",
      body: JSON.stringify({ note }),
    });
  }

  async retryEnquiryNotification(id: string) {
    return this.request<{ message: string; notificationStatus: string }>(
      `/enquiries/${encodeURIComponent(id)}/retry-notification`,
      { method: "POST" },
    );
  }

  async updateHomepageSettings(
    settings: Pick<HomepageSettings, "heroSlides" | "featuredCategorySlugs">,
  ) {
    return this.request<{ message: string; settings: HomepageSettings }>(
      "/site-settings/homepage",
      {
        method: "PUT",
        body: JSON.stringify(settings),
      },
    );
  }

  // Image endpoints
  async uploadImage(file: File) {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch(`${this.baseURL}/images/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: "Upload failed" }));
      throw new Error(error.message || "Upload failed");
    }

    return response.json();
  }

  async uploadMultipleImages(files: File[]) {
    const uploadPromises = files.map((file) => this.uploadImage(file));
    return Promise.all(uploadPromises);
  }

  getImageUrl(imageId: string) {
    return `${this.baseURL}/images/${imageId}`;
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
