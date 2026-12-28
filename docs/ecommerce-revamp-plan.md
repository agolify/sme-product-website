# Dawa Coffee Machines e-commerce revamp

Implementation and rollout plan, audited against the current repository on 7 December 2026.

## Product direction

Dawa’s catalogue is an inquiry-led equipment storefront. Customers browse products, save a selection, submit their contact details and then choose whether to continue in WhatsApp. The site does not take payment, reserve stock, promise delivery, or confirm an order.

The application currently in this repository is Vite, React 18, React Router and TypeScript on the frontend, with an Express and Mongoose API backed by MongoDB. It is not a Next.js application. Keep the existing stack and its deployed URL contracts; do not begin a framework migration as part of this revamp.

The established visual direction is a light catalogue with white and pale-gray surfaces, Dawa blue as the primary action colour, navy text, and a restrained cyan accent. These choices match the existing Dawa logo and the supplied campaign artwork.

## Repository audit

### Architecture and routes

- The SPA entry and page routes are in src/App.tsx. Vite configuration and TypeScript settings are in vite.config.ts and the tsconfig files.
- The shared public shell is in src/components/Navbar.tsx and src/components/Footer.tsx. Product browsing is in src/pages/Products.tsx and src/pages/Category.tsx; details are in src/pages/ProductDetails.tsx.
- Express is started by backend/server.js. Product and search APIs are in backend/routes/products.js; category management is in backend/routes/categories.js; sign-in and account management are in backend/routes/auth.js; image upload and GridFS delivery are in backend/routes/images.js.
- MongoDB models are in backend/models. Products are stored in Product; category records are in Category; homepage slides and featured categories are in SiteSettings; manager accounts use User.
- Product images may be external URLs or GridFS file references. Product.image is the primary image and Product.images holds additional images. GridFS files and chunks are stored in uploads.files and uploads.chunks.
- Admin and merchant roles are the existing staff roles. Product and category records can be archived; the intended behavior is to preserve those records and their image references.
- The site is served through Vercel configuration in vercel.json. The API base URL is configured with VITE_API_URL. scripts/sitemap.js fetches the public product and category APIs and writes static route pages and sitemap.xml into dist.

### Existing product and category data

- Product.price is a required free-form string. It can contain a numeric value, a currency-prefixed amount, or quote text. Treating every digit in this field as a price would incorrectly turn labels such as “From 10,000” into a numeric amount.
- Product.category is the legacy category label. Product.categoryId is the new optional reference to Category. Product.legacyCategory and previousSlugs preserve the old label and URL aliases for compatibility.
- Product has condition, stock, published, status, brand, model number, SKU, specifications, compatibility, warranty, promotion dates, and a generated slug. Existing public records without published or status fields remain visible unless explicitly hidden or archived.
- The taxonomy proposal in backend/scripts/catalog-dump1-category-map.json contains seven top-level categories and 36 explicit product ID assignments. It is a static source map, not proof of the current live catalogue. It must be reconciled against a current database export before apply.
- Category browsing supports roots and subcategories, previous-slug aliases, legacy names, filters, and product counts. The map is a baseline; do not assign products by broad name matching or silently move products that have not been reviewed.

### Existing customer experience

- Product search and listing use the server-side filters and bounded pagination in backend/routes/products.js. The frontend exposes search, category, condition, availability, price range, and sorting controls.
- Product details include image selection, specifications, compatibility, warranty, condition, availability, related products, canonical metadata, and product JSON-LD when a valid numeric price exists.
- The cart is a saved local selection, not a checkout. It now submits the selection and contact details to the enquiry API before enabling the WhatsApp continuation.
- The contact form now saves to the same enquiry store. The old POST /api/contact endpoint remains as a backward-compatible path for older clients.
- Admin product, category, and homepage settings screens are part of the existing dashboard. The enquiry inbox is added as another dashboard section.

## Data and migration decisions

### Product price compatibility

Keep Product.price as the customer-facing display string. Product.priceAmount is an optional numeric KES value for comparison, sorting, filters, promotions, and structured data. Populate it only from an explicit value or a strictly unambiguous legacy string such as “KES 12,500” or “12500”. Preserve ambiguous labels verbatim and leave priceAmount empty until reviewed.

The public catalogue continues to render price text even when priceAmount is empty. Price filters, price sorting, promotion validation, and Product Offer structured data must use the numeric value only. Customer-facing inquiry snapshots retain both priceDisplay and priceAmount.

### Enquiry records and retention

Enquiry stores customer contact details, source, message, product ID and title/price snapshots, status, assignee, follow-up date, notification state, and an internal activity timeline. The public API derives item snapshots from MongoDB rather than trusting customer-supplied titles or prices.

Status moves through New, Contacted, Quoted, and Closed. Existing active admin and merchant users can be assigned. Follow-up dates are internal reminders visible in the admin inbox; no automated customer reminder is sent. Closed records receive a 90-day purgeAfter date and a MongoDB TTL index. Reopening a record clears that expiry.

Public submissions are idempotent when given an Idempotency-Key. The database record is saved before internal email notification is attempted, so email provider failure cannot discard a customer inquiry. The API is rate limited.

### Protecting the existing catalogue

backend/scripts/backup-catalog.js creates a compressed full mongodump archive, including GridFS, and a manifest with database, product, category, GridFS, and image-reference counts. It requires an exact database confirmation and an output directory outside the repository. The archive and manifest are restricted to owner read/write permissions.

backend/scripts/migrate-catalog-taxonomy.js is read-only by default. Applying requires the explicit write environment flag, database confirmation, a matching full-backup manifest, unchanged catalog/GridFS record counts since backup, no unresolved product mappings, and a mapping that covers every non-archived product. It writes a second taxonomy snapshot beside the full backup before updating category assignments. It never deletes products, enquiries, or GridFS images.

The 36 IDs in the checked-in mapping are not a complete live inventory check. Do not run the migration against production from this repository as-is. First export the current catalogue, reconcile every active and hidden non-archived product by unique ID or SKU, dry-run against staging, restore the full archive into a separate database to prove recoverability, and freeze catalog writes between the final backup and apply. Keep the original archive and taxonomy snapshot until counts, image references, category pages, aliases, and enquiry flows have been reviewed.

## Brand and supplied asset audit

The Dawa mark is public/coffee-machines.png, also present byte-for-byte in src/assets/coffee-machines.png and public/hero/coffee-machines.png. It is a 347 by 286 transparent PNG with a navy coffee-machine “D” mark and royal-blue lettering. The raster’s wordmark visibly reaches the right edge around “Dawa CA”; keep it at a restrained size and do not stretch it. Do not use src/assets/adan-logo as Dawa branding; that file is an ADAN Quality Equipment mark.

The current design tokens are in src/index.css. The light theme uses white surfaces, navy foreground text, primary Dawa blue, a cyan accent, and pale neutral borders. index.html previously forced the dark theme, which conflicted with the supplied blue-on-transparent mark; that forced class has been removed. Open Graph and LocalBusiness imagery now refer to the supplied public Dawa mark rather than a missing LOGO2.png.

Homepage campaign artwork is separate from category strips:

| Asset | Dimensions | Intended use | Integration |
| --- | ---: | --- | --- |
| public/hero/hero1.jfif | 1584 × 672 | Commercial coffee machine homepage slide | Show as a full-width responsive image with natural ratio; the poster already contains its headline, copy, CTA, and logo. |
| public/hero/hero2.jfif | 1376 × 768 | Commercial kitchen and refrigeration homepage slide | Show the complete image at its natural ratio. Do not crop it into a fixed-height hero. |
| public/hero/hero3.jfif | 1376 × 768 | Refurbished equipment homepage slide | Show the complete image at its natural ratio. |
| public/hero/hero-strip1.jfif | 2199 × 464 | Coffee equipment category strip | Use only on matching category pages; preserve the entire strip. |
| public/hero/hero-strip2.jfif | 2444 × 432 | Commercial kitchen and refrigeration category strips | Use only on matching category pages; preserve the entire strip. |
| public/hero/hero-strip3.jfif | 2417 × 432 | Refurbished equipment category strip | Use only on matching category pages; preserve the entire strip. |
| public/coffee-machines-kenya.jpg | 960 × 1280 | Existing Dawa storefront photo | Use as real business context on About or Contact pages if desired; it is not a logo or campaign banner. |

The homepage carousel now links the complete poster and places its controls below the artwork. Accessible slide titles and descriptions are supplied as screen-reader text; extra text is not laid over the artwork. Category strips are rendered at full width with height derived from their natural aspect ratio, with the semantic category heading below. Category asset resolution rejects homepage hero filenames.

## Implemented scope

- Added numeric price parsing that rejects ambiguous legacy strings while retaining the display text.
- Added persistent public enquiries, product snapshots, duplicate protection, notifications, manager APIs, assignment, notes, status history, internal follow-up, and 90-day closed-record expiry.
- Preserved POST /api/contact while routing it into the same enquiry store.
- Added the admin enquiry inbox and active manager/merchant selector.
- Added a guarded full-database/GridFS backup tool and a guarded taxonomy migration with dry-run, full mapping coverage, rollback snapshot, and no image deletion.
- Added full-proportion use of the supplied homepage heroes and separate category strip rendering.
- Added route-level frontend lazy loading and staging overrides for the static SEO generator.
- Existing search, filtering, sorting, mobile navigation, category management, product details, archived record handling, and sitemap generation remain on the existing stack.

No database backup or migration has been run in this work session. No live product count, image count, category assignment count, or mail-provider delivery result is asserted here.

## Sequential delivery roadmap

### Phase 0 — Establish a recoverable catalogue baseline

**Objective:** Know exactly which records and image references exist before changing taxonomy or normalized prices.

**Features:** Inventory export, duplicate/invalid SKU review, a complete product-to-category review, image-reference sampling, and a full backup that can be restored to a separate database.

**Database/model changes:** None during inventory. Preserve all Product, Category, User, SiteSettings, and GridFS records in the archive.

**Backend/API changes:** Use the read-only mode of backend/scripts/migrate-catalog-taxonomy.js to report active products, category labels, map coverage, and unresolved IDs. Use backend/scripts/backup-catalog.js only against the approved staging database and an external backup directory.

**Frontend changes:** None. Confirm that current public product and legacy category routes have been recorded for regression checks.

**Admin dashboard changes:** Temporarily freeze catalog edits during the final backup and migration window. Do not disable read-only public browsing.

**Existing files affected:** backend/scripts/catalog-dump1-category-map.json; backend/scripts/migrate-catalog-taxonomy.js; backend/models/Product.js; backend/models/Category.js; backend/routes/images.js.

**New files required:** A reviewed environment-specific mapping file kept outside the repository; a full archive and manifest; a restore verification report.

**Dependencies:** Access to a staging MongoDB URI, mongodump, a current export, and a named reviewer for each unmapped product.

**Risks:** Stale checked-in IDs; writes between backup and apply; external image URLs that are no longer reachable; GridFS files with no current product reference.

**Testing requirements:** Restore the archive to an isolated database; compare product/category/User counts and GridFS file/chunk counts; sample image references; run a dry-run and require zero unresolved or unassigned non-archived products; verify the migration rejects mismatched database names and stale count manifests.

**Definition of done:** The archive is readable and restorable; every current non-archived product has a reviewed mapping; dry-run counts match the source database; the staging-only target and write window are documented.

### Phase 1 — Deploy compatible product and enquiry data contracts

**Objective:** Establish safe numeric price semantics and durable enquiry handling before customer-facing redesign depends on them.

**Features:** Optional numeric KES price; strict legacy parsing; inquiry persistence; idempotency; server-derived item snapshots; notification status; workflow, assignee, notes, and retention.

**Database/model changes:** Product.priceAmount remains optional alongside Product.price. Add Enquiry with item snapshots and activity entries, unique sparse idempotency key, status/due indexes, and TTL index on purgeAfter. Verify the MongoDB TTL index exists in staging.

**Backend/API changes:** backend/services/enquiryService.js; backend/routes/enquiries.js; backward-compatible backend/routes/contact.js; manager directory in backend/routes/auth.js; numeric price behavior in backend/routes/products.js; mount the routes in backend/server.js.

**Frontend changes:** src/lib/api.ts; src/lib/pricing.ts; customer cart and contact submission.

**Admin dashboard changes:** Add a durable enquiry inbox before moving customers onto the new submission path; keep product create/edit able to retain display strings.

**Existing files affected:** backend/models/Product.js; backend/routes/products.js; backend/routes/contact.js; backend/routes/auth.js; backend/server.js; src/lib/api.ts; src/pages/Contact.tsx; src/pages/Cart.tsx.

**New files required:** backend/models/Enquiry.js; backend/services/enquiryService.js; backend/routes/enquiries.js; backend/utils/pricing.js; src/pages/AdminEnquiries.tsx.

**Dependencies:** MongoDB connectivity, existing User roles, RESEND_API_KEY, CONTACT_RECEIVER_EMAIL, a verified CONTACT_FROM_EMAIL, and VITE_API_URL pointing at the intended API.

**Risks:** Email outages; duplicate requests; weak deployment configuration for indexes; in-memory rate limiting across multiple API instances; legacy labels that cannot safely become numeric.

**Testing requirements:** Test valid/invalid contact data; require one contact method; verify duplicate idempotency keys create one record; verify the server snapshots current product data; simulate mail failure and confirm the record remains; verify manager-only APIs; verify assignment rejects inactive or non-manager users; verify status history, note limits, follow-up changes, close/reopen expiry, and TTL index creation; test numeric and ambiguous legacy price cases.

**Definition of done:** Submissions survive notification failure; duplicate retries are safe; public responses contain no internal notes or customer data from other records; manager workflows work with existing accounts; numeric and display prices remain separate.

### Phase 2 — Reconcile taxonomy and finish catalog administration

**Objective:** Normalize category relationships without losing existing product identities, image references, or URLs.

**Features:** Seven-root starting taxonomy, reviewed subcategories, category descriptions/banners/SEO fields, product assignment, legacy aliases, archived-category protection, and admin workflows.

**Database/model changes:** Create or update Category records; populate Product.categoryId and Product.legacyCategory only from the reviewed map; assign stable slugs and preserve previousSlugs. Backfill priceAmount only where strict parsing is unambiguous.

**Backend/API changes:** Use backend/routes/categories.js and backend/routes/products.js; dry-run then apply backend/scripts/migrate-catalog-taxonomy.js. Keep product deletion soft-archive and do not alter GridFS.

**Frontend changes:** src/lib/categories.ts; src/lib/category-assets.ts; category selectors and breadcrumbs; src/pages/Category.tsx; src/pages/Products.tsx.

**Admin dashboard changes:** Products, archive/restore, category create/edit/archive, map-legacy category operation, product numeric amount, homepage category selection.

**Existing files affected:** backend/models/Product.js; backend/routes/products.js; backend/server.js; src/pages/Admin.tsx; src/lib/api.ts; src/components/Navbar.tsx.

**New files required:** backend/models/Category.js; backend/routes/categories.js; src/pages/AdminCatalogSettings.tsx; a reviewed mapping file outside the repository for each environment.

**Dependencies:** Phase 0 backup and Phase 1 model deployment; complete and approved live catalog mapping.

**Risks:** Incorrectly classifying spare parts; duplicate slugs; losing old links; applying a sample map with IDs from another database; attempting to delete images while archiving.

**Testing requirements:** Verify dry-run coverage; verify duplicate and missing IDs fail closed; test root and subcategory product counts; test legacy-name and prior-slug resolution; test archive/restore; verify product and GridFS counts are unchanged; compare old and new category URLs.

**Definition of done:** Every live non-archived product appears in one reviewed category; legacy routes still resolve; products and GridFS records are unchanged in count; rollback snapshot and full archive remain available.

### Phase 3 — Complete customer browsing and enquiry handoff

**Objective:** Let customers discover equipment and submit useful, recoverable inquiries on mobile and desktop.

**Features:** Homepage/category browsing, search, filters, price sorting, product details, related products, wishlist, local enquiry cart, contact form, saved submission confirmation, and optional WhatsApp continuation.

**Database/model changes:** No additional migrations beyond Phase 1 and the reviewed taxonomy. Enquiry snapshots store stable item identity, title, quantity, and current display/numeric price.

**Backend/API changes:** Verify public product/category/search APIs and /api/enquiries; retain the legacy /api/contact endpoint.

**Frontend changes:** src/pages/Index.tsx; src/pages/Products.tsx; src/pages/Category.tsx; src/pages/ProductDetails.tsx; src/pages/Cart.tsx; src/pages/Contact.tsx; src/components/ProductCard.tsx; src/components/CategoryNavigation.tsx; src/lib/api.ts.

**Admin dashboard changes:** Reconcile customer submission status and notification failures through the Phase 1 inbox; make product availability and price labels accurate.

**Existing files affected:** The browsing and product page files above, shared navigation and footer, and Product API types.

**New files required:** No new storefront page is required beyond the cart and enquiry inbox additions already made.

**Dependencies:** Phase 1 durable enquiry API and Phase 2 category resolution; current product images and category data.

**Risks:** Stale cart product IDs; stock is informational, not reserved; customers may mistake an inquiry for a confirmed order; mobile filters may become cumbersome.

**Testing requirements:** Verify search by title, brand, model, SKU, compatibility, and synonyms; verify filters and sort order; verify unknown prices remain outside numeric price filters; test product gallery, related products, cart changes, optional email/phone rules, failed submissions, idempotent retries, and WhatsApp visibility only after a successful save; test keyboard and mobile viewport flows.

**Definition of done:** The full browse-to-saved-enquiry path works without checkout or stock reservation; every WhatsApp cart handoff references a persisted enquiry; the inquiry can be located and assigned in Admin.

### Phase 4 — Apply the Dawa visual system and supplied artwork

**Objective:** Present the established Dawa brand consistently while using the supplied artwork intact.

**Features:** Light catalogue theme, blue/navy accents, responsive homepage hero carousel, category strips, responsive product cards, clear navigation and contact actions.

**Database/model changes:** SiteSettings.heroSlides and Category.bannerImage remain the editable configuration points. No new image assets are generated.

**Backend/API changes:** Keep homepage settings and category image fields internal-link/image-reference validation in place.

**Frontend changes:** src/index.css; index.html; src/components/BusinessBannerCarousel.tsx; src/components/CategoryBanner.tsx; src/lib/category-assets.ts; src/components/Navbar.tsx; src/pages/Index.tsx.

**Admin dashboard changes:** Preview full homepage art and category strips, edit destinations, descriptions and labels, and keep the two asset groups distinct.

**Existing files affected:** Homepage, category pages, navigation, theme tokens, homepage settings model/routes, and admin settings.

**New files required:** No replacement art. Use only existing files in public/hero.

**Dependencies:** Phase 2 category slugs for precise destinations; approved asset paths.

**Risks:** Source poster copy is embedded and may be too small on narrow displays; the supplied logo raster has a tight right edge; cropping or overlaying text would obscure source artwork.

**Testing requirements:** Inspect hero1/hero2/hero3 and all three strips at narrow and wide viewports; verify complete source image bounds remain visible; test carousel pause, reduced-motion behavior, controls, keyboard use, and link destinations; compare light-theme contrast and Dawa blue/navy treatment.

**Definition of done:** Hero posters are full-width and uncropped; category pages use only strip art; no duplicate overlay copy obscures the poster; logo is not stretched; mobile navigation and catalog controls remain usable.

### Phase 5 — SEO, performance, release, and operational checks

**Objective:** Release the new catalog and enquiry journeys with valid URLs, metadata, monitoring, and recovery steps.

**Features:** Static product/category pages, canonical links, sitemap, Product JSON-LD only for validated numeric prices, LocalBusiness metadata, lazy route chunks, image loading hints, and launch review.

**Database/model changes:** No extra product migration. Confirm indexes and retention behavior in the target database.

**Backend/API changes:** Check API health, CORS allowlist, rate-limit behavior, notification configuration, and manager access. Set CORS_ORIGINS for the staging and production storefront domains, and set TRUST_PROXY_HOPS to the exact number of trusted reverse-proxy hops so public rate limits use the client address. Do not expose internal notification error details publicly.

**Frontend changes:** scripts/sitemap.js; index.html; src/lib/seo.ts; src/App.tsx; vercel.json; VITE_API_URL, VITE_SITE_URL, and SITE_URL build environment.

**Admin dashboard changes:** Verify a staged enquiry end-to-end, retry a failed notification, close and reopen a record, and confirm the team can filter by status/owner/due date.

**Existing files affected:** Static SEO generation, Vercel rewrites/headers, route metadata, and app page loading.

**New files required:** Release checklist and staging verification results; no new runtime service is required.

**Dependencies:** All preceding phases; a staging API and domain; authorized production release; tested restore archive.

**Risks:** The default sitemap API URL is production; never run the full build unintentionally against production during local verification. Large original hero assets and existing libraries can affect download size. Static routes depend on a successful sitemap generation step.

**Testing requirements:** Build the SPA with Vite; build the sitemap with VITE_API_URL, VITE_SITE_URL, and SITE_URL explicitly set to staging; inspect canonical, robots, Open Graph, Product JSON-LD, category aliases, and sitemap entries; verify Vercel refreshes on product/category/admin/cart routes; run accessibility, mobile, API authorization, rate-limit, enquiry, migration dry-run, image, and restore checks; monitor API errors and mail notification failure rates after release.

**Definition of done:** Staging pages and sitemap contain only staging catalogue data and staging canonical URLs; production release has approved backup and mapping; customer flows pass; admin can process inquiries; URLs and images remain intact; post-release error and notification checks are green.

## Current implementation status and release boundary

The code changes for Phases 1, 3, 4, and the tooling for Phases 0 and 2 are in the workspace. Phase 2 still requires a current catalog export and a reviewed complete mapping. Phase 0 still requires an actual staging backup restore. Phase 5 still requires a staging API/domain build and deployment verification.

The repository contains in-progress changes predating this implementation. Preserve them during review. No production or staging database was connected, no backup command was executed, no taxonomy migration was applied, and no external email was sent in this session.

