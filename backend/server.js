const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/db.js");

require("dotenv").config();

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const imageRoutes = require("./routes/images");
const contactRoutes = require("./routes/contact.js");
const categoryRoutes = require("./routes/categories.js");
const siteSettingsRoutes = require("./routes/siteSettings.js");
const enquiryRoutes = require("./routes/enquiries.js");

const app = express();
const PORT = process.env.PORT || 5000;
const trustProxyHops = process.env.TRUST_PROXY_HOPS;
if (/^\d+$/.test(trustProxyHops || "")) app.set("trust proxy", Number(trustProxyHops));
const defaultOrigins =
  process.env.NODE_ENV === "production"
    ? [
        "https://adan-abuya.vercel.app",
        "https://www.dawacoffeemachienesandaccessories.com",
      ]
    : [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
        "http://172.30.187.169:8080",
      ];
const configuredOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(
  cors({
    origin: [...new Set([...defaultOrigins, ...configuredOrigins])],
    credentials: true,
  }),
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // limit each IP to 100 requests per windowMs
});
app.use(limiter);
//GATEWAY HANDLER
app.use((req, res, next) => {
  console.log(`Received request method: ${req.method} of URL: ${req.url}`);

  next();
});

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/site-settings", siteSettingsRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/images", imageRoutes);
app.use("/api/contact", contactRoutes);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: "Something went wrong!",
    error: process.env.NODE_ENV === "development" ? err.message : {},
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({ message: "Route not found" });
});
//CONNECT TO DATABASE AND START SERVER
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV} mode on port ${PORT}`,
    );
  });
});
