import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const SITE_URL = (process.env.SITE_URL || "https://www.dawacoffeemachienesandaccessories.com").replace(/\/$/, "");
const API_URL = (process.env.VITE_API_URL || "https://api.dawacoffeemachienesandaccessories.com/api").replace(/\/$/, "");
const DIST = path.resolve("dist");

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const slugify = (value = "") => String(value).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const productId = (product) => String(product._id || product.id || "");
const productSlug = (product) => String(product.slug || productId(product));
const productUrl = (product) => `${SITE_URL}/product/${encodeURIComponent(productSlug(product))}`;
const categorySlug = (category) => String(category.slug || slugify(category.name || category));
const categoryPath = (category) => {
  const slug = categorySlug(category);
  const parentSlug = typeof category.parent === "object" && category.parent ? categorySlug(category.parent) : "";
  return parentSlug ? `/categories/${encodeURIComponent(parentSlug)}/${encodeURIComponent(slug)}` : `/categories/${encodeURIComponent(slug)}`;
};
const categoryAliases = (category) => {
  const currentParentSlugs = typeof category.parent === "object" && category.parent ? [categorySlug(category.parent)] : [];
  const previousParentSlugs = typeof category.parent === "object" && category.parent ? (category.parent.previousSlugs || []) : [];
  const parentSlugs = [...new Set([...currentParentSlugs, ...previousParentSlugs])];
  const categorySlugs = [...new Set([categorySlug(category), ...(category.previousSlugs || [])])];
  return parentSlugs.length
    ? parentSlugs.flatMap((parentSlug) => categorySlugs.map((slug) => `/categories/${encodeURIComponent(parentSlug)}/${encodeURIComponent(slug)}`))
    : categorySlugs.map((slug) => `/categories/${encodeURIComponent(slug)}`);
};
const LEGACY_PRICE_PATTERN = /^(?:(?:KES|KSh)\s*)?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/i;
const priceValue = (value) => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (!text || (typeof value === "string" && !LEGACY_PRICE_PATTERN.test(text))) return null;
  const amount = Number(text.replace(/^(?:KES|KSh)\s*/i, "").replace(/,/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
};
const productPriceValue = (product) => product.priceAmount != null
  ? priceValue(product.priceAmount)
  : priceValue(product.price);
const priceLabel = (display, amount) => {
  const text = String(display || "").trim();
  const parsed = priceValue(text);
  if (text && parsed === null) return text;
  const value = parsed ?? amount;
  return value === null ? "Contact Dawa to confirm current price." : "KES " + new Intl.NumberFormat("en-KE").format(value);
};
const publicProductPath = (product) => `/product/${encodeURIComponent(productSlug(product))}`;
const legacyProductPath = (product) => `/product/${encodeURIComponent(productId(product))}`;
const productCategoryPath = (product) => product.categorySlug
  ? categoryPath({ name: product.categoryName || product.category, slug: product.categorySlug, parent: product.categoryParentSlug ? { slug: product.categoryParentSlug } : null })
  : categoryPath({ name: product.categoryName || product.category });

const [productResponse, categoryResponse] = await Promise.all([
  fetch(`${API_URL}/products`),
  fetch(`${API_URL}/categories`).catch(() => null),
]);
if (!productResponse.ok) throw new Error(`SEO build could not fetch the product catalogue (${productResponse.status})`);
const products = (await productResponse.json()).filter((product) => productId(product) && product.title && product.category);
const categories = categoryResponse?.ok ? await categoryResponse.json() : [];
const usableCategories = categories.length ? categories : [...new Set(products.map((product) => product.category))].map((name) => ({ name, slug: slugify(name), parent: null }));
const baseHtml = await readFile(path.join(DIST, "index.html"), "utf8");

function makePage({ title, description, url, content, schema, robots = "index, follow" }) {
  let html = baseHtml
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/i, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${escapeHtml(url)}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i, `<meta property="og:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i, `<meta property="og:description" content="${escapeHtml(description)}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i, `<meta property="og:url" content="${escapeHtml(url)}" />`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i, `<meta name="robots" content="${robots}" />`)
    .replace('<div id="root"></div>', `<div id="root">${content}</div>`);
  if (schema) {
    const marker = schema["@type"] === "Product" ? ' data-page-product-schema="true"' : "";
    html = html.replace("</head>", `<script type="application/ld+json"${marker}>${JSON.stringify(schema).replace(/</g, "\\u003c")}</script></head>`);
  }
  return html;
}

async function writeRoute(route, html) {
  const output = path.join(DIST, route, "index.html");
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, html);
}

for (const product of products) {
  const canonicalPath = publicProductPath(product);
  const url = `${SITE_URL}${canonicalPath}`;
  const title = `${product.title} | Dawa Coffee Machines Kenya`;
  const description = `${product.title} from Dawa Coffee Machines in Nairobi, Kenya. ${product.category}. ${String(product.description || "Contact us for details.").slice(0, 180)}`;
  const image = product.image || "";
  const amount = productPriceValue(product);
  const sale = priceValue(product.salePrice);
  const now = Date.now();
  const saleStart = Date.parse(product.promotionStartsAt || "");
  const saleEnd = Date.parse(product.promotionEndsAt || "");
  const saleActive = sale !== null && amount !== null && sale < amount && Number.isFinite(saleStart) && Number.isFinite(saleEnd) && saleStart <= now && now < saleEnd;
  const schema = amount ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: [image, ...(product.images || [])].filter(Boolean),
    category: product.category,
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(product.modelNumber ? { model: product.modelNumber } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...((Object.keys(product.specifications || {}).length || product.compatibility?.length) ? {
      additionalProperty: [
        ...Object.entries(product.specifications || {}).map(([name, value]) => ({ "@type": "PropertyValue", name, value: String(value) })),
        ...(product.compatibility?.length ? [{ "@type": "PropertyValue", name: "Compatible equipment", value: product.compatibility.join(", ") }] : []),
      ],
    } : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "KES",
      price: saleActive ? sale : amount,
      ...(typeof product.stock === "number" ? { availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } : {}),
      ...(product.condition ? { itemCondition: `https://schema.org/${product.condition === "New" ? "NewCondition" : product.condition === "Refurbished" ? "RefurbishedCondition" : "UsedCondition"}` } : {}),
    },
  } : null;
  const priceContent = amount ? `<p>${escapeHtml(saleActive ? priceLabel(product.salePrice, sale) : priceLabel(product.price, amount))}</p>${saleActive ? `<p>Regular price <s>${escapeHtml(priceLabel(product.price, amount))}</s></p>` : ""}` : `<p>${escapeHtml(priceLabel(product.price, amount))}</p>`;
  const stock = typeof product.stock === "number" ? product.stock > 0 ? `${product.stock} listed in stock` : "Availability to confirm" : "Contact Dawa to confirm availability";
  const displayCategory = product.categoryName || product.category;
  const specificationRows = Object.entries(product.specifications || {}).filter(([, value]) => value !== "" && value !== null && value !== undefined).map(([key, value]) => `<dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd>`).join("");
  const compatibility = (product.compatibility || []).map((value) => `<li>${escapeHtml(value)}</li>`).join("");
  const warranty = product.warranty ? `<p><strong>Warranty:</strong> ${escapeHtml(product.warranty)}</p>` : "";
  const content = `<main><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/products">Products</a> / <a href="${productCategoryPath(product)}">${escapeHtml(displayCategory)}</a></nav><article><p>${escapeHtml(product.condition || "Condition to confirm")}${product.brand ? ` · ${escapeHtml(product.brand)}` : ""}</p><h1>${escapeHtml(product.title)}</h1>${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.title)}" width="640" style="max-width:100%;height:auto" />` : ""}${priceContent}<p>${escapeHtml(product.description)}</p><p>Availability: ${escapeHtml(stock)}</p>${product.modelNumber ? `<p>Model: ${escapeHtml(product.modelNumber)}</p>` : ""}${product.sku ? `<p>SKU: ${escapeHtml(product.sku)}</p>` : ""}${specificationRows ? `<h2>Technical specifications</h2><dl>${specificationRows}</dl>` : ""}${compatibility ? `<h2>Compatibility</h2><ul>${compatibility}</ul>` : ""}${warranty}<p><a href="tel:+254114100019">Call Dawa</a> · <a href="https://wa.me/254114100019?text=${encodeURIComponent(`Hi, I'm interested in: ${product.title}`)}">Ask about this product on WhatsApp</a></p></article></main>`;
  const html = makePage({ title, description, url, content, schema });
  const canonicalRoute = canonicalPath.replace(/^\//, "");
  await writeRoute(canonicalRoute, html);
  const idPath = legacyProductPath(product).replace(/^\//, "");
  if (idPath !== canonicalRoute) await writeRoute(idPath, html);
  for (const previousSlug of product.previousSlugs || []) {
    const previousRoute = `product/${encodeURIComponent(previousSlug)}`;
    if (previousRoute !== canonicalRoute) await writeRoute(previousRoute, html);
  }
}

const indexableCategories = usableCategories.filter((item) => item.isActive !== false && (item.productCount === undefined || item.productCount > 0));
for (const category of indexableCategories) {
  const url = `${SITE_URL}${categoryPath(category)}`;
  const categoryNames = [category.name, ...(category.legacyNames || [])].filter(Boolean);
  const categoryIds = new Set([String(category._id || "")]);
  let parentIds = [String(category._id || "")];
  for (let depth = 0; depth < 4 && parentIds.length; depth += 1) {
    parentIds = usableCategories.filter((item) => typeof item.parent === "object" && item.parent && parentIds.includes(String(item.parent._id))) .map((item) => String(item._id));
    parentIds.forEach((id) => categoryIds.add(id));
  }
  const items = products.filter((product) => categoryIds.has(String(product.categoryId || "")) || (!product.categoryId && categoryNames.some((name) => product.category === name)));
  const title = category.seoTitle || `${category.name} in Kenya | Dawa Coffee Machines`;
  const description = category.seoDescription || category.description || `Browse ${category.name.toLowerCase()} available from Dawa Coffee Machines in Nairobi, Kenya. Contact us to confirm current stock and pricing.`;
  const links = items.map((product) => `<li><a href="${publicProductPath(product)}">${escapeHtml(product.title)}</a>${product.price || product.priceAmount !== undefined ? ` — ${escapeHtml(priceLabel(product.price, productPriceValue(product))) }` : ""}</li>`).join("");
  const parent = typeof category.parent === "object" && category.parent ? `<a href="${categoryPath(category.parent)}">${escapeHtml(category.parent.name)}</a> / ` : "";
  const content = `<main><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/products">Products</a> / ${parent}${escapeHtml(category.name)}</nav><h1>${escapeHtml(category.name)} in Kenya</h1>${description ? `<p>${escapeHtml(description)}</p>` : ""}<p>${items.length} listed ${items.length === 1 ? "product" : "products"}.</p><ul>${links}</ul><p><a href="/contact">Contact Dawa about ${escapeHtml(category.name.toLowerCase())}</a></p></main>`;
  const html = makePage({ title, description, url, content });
  await writeRoute(categoryPath(category).replace(/^\//, ""), html);
  for (const aliasPath of categoryAliases(category)) {
    if (aliasPath !== categoryPath(category)) await writeRoute(aliasPath.replace(/^\//, ""), html);
  }
  const legacyUrl = `/category/${categorySlug(category)}`;
  if (legacyUrl !== categoryPath(category)) await writeRoute(legacyUrl.replace(/^\//, ""), html);
  for (const previousSlug of category.previousSlugs || []) {
    const previousPath = `/category/${encodeURIComponent(previousSlug)}`;
    if (previousPath !== categoryPath(category)) await writeRoute(previousPath.replace(/^\//, ""), html);
  }
  for (const legacyName of category.legacyNames || []) {
    const legacyNameUrl = `/category/${slugify(legacyName)}`;
    if (legacyNameUrl !== categoryPath(category)) await writeRoute(legacyNameUrl.replace(/^\//, ""), html);
  }
}

const categoryLinks = indexableCategories.map((category) => `<li><a href="${categoryPath(category)}">${escapeHtml(category.name)} in Kenya</a></li>`).join("");
const productLinks = products.map((product) => `<li><a href="${publicProductPath(product)}">${escapeHtml(product.title)}</a></li>`).join("");
const staticPages = [
  { route: "products", title: "Coffee Machines, Spare Parts & Equipment | Dawa Kenya", description: "Browse available coffee machines, spare parts and commercial equipment from Dawa in Nairobi, Kenya.", content: `<main><h1>Coffee machines and commercial equipment in Kenya</h1><p>Browse coffee machines, spare parts, refrigeration and commercial kitchen equipment available from Dawa in Nairobi. Contact us to confirm stock and pricing.</p><h2>Shop by category</h2><ul>${categoryLinks}</ul><h2>Current products</h2><ul>${productLinks}</ul></main>` },
  { route: "about", title: "About Dawa Coffee Machines | Nairobi, Kenya", description: "Learn about Dawa Coffee Machines and Accessories, a Nairobi supplier of coffee machines, spare parts and commercial equipment.", content: `<main><h1>About Dawa Coffee Machines and Business Equipment</h1><p>Dawa supplies coffee machines, spare parts and commercial equipment to cafes, restaurants and businesses in Nairobi and across Kenya.</p><p><a href="/products">Browse current products</a> or <a href="/contact">contact Dawa</a> for assistance.</p></main>` },
  { route: "contact", title: "Contact Dawa Coffee Machines | Eastleigh, Nairobi", description: "Contact Dawa in Eastleigh, Nairobi for coffee machine sales, spare parts and commercial equipment enquiries.", content: `<main><h1>Contact Dawa Coffee Machines in Nairobi</h1><p>Ask about coffee machines, spare parts and commercial equipment at our Eastleigh, Nairobi location.</p><p>Call <a href="tel:+254114100019">+254 114 100 019</a> or <a href="https://wa.me/254114100019">message us on WhatsApp</a>.</p><address>Eastleigh, Nairobi, Kenya.</address></main>` },
];
for (const page of staticPages) {
  await writeRoute(page.route, makePage({ ...page, url: `${SITE_URL}/${page.route}` }));
}

const homeContent = `<main><h1>Coffee machines and commercial equipment in Kenya</h1><p>Dawa Coffee Machines supplies coffee equipment, spare parts and commercial kitchen equipment in Nairobi, Kenya. Contact Dawa to confirm current stock and pricing.</p><h2>Browse equipment</h2><ul>${categoryLinks}</ul><p><a href="/products">View all current products</a> · <a href="/contact">Contact Dawa in Nairobi</a></p></main>`;
await writeFile(path.join(DIST, "index.html"), makePage({
  title: "Coffee Machines & Commercial Equipment in Kenya | Dawa",
  description: "Browse coffee machines, spare parts and commercial catering equipment in Nairobi, Kenya. Contact Dawa to confirm current stock and pricing.",
  url: `${SITE_URL}/`, content: homeContent,
}));

const staticUrls = ["/", "/products", "/about", "/contact"];
const urls = [
  ...staticUrls.map((url) => `<url><loc>${SITE_URL}${url}</loc></url>`),
  ...indexableCategories.map((category) => `<url><loc>${SITE_URL}${categoryPath(category)}</loc></url>`),
  ...products.map((product) => `<url><loc>${productUrl(product)}</loc>${product.updatedAt ? `<lastmod>${new Date(product.updatedAt).toISOString()}</lastmod>` : ""}</url>`),
];
await writeFile(path.join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`);
console.log(`Generated ${products.length} product pages, ${indexableCategories.length} category pages and sitemap entries in dist/.`);
