const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const blogRoutes = require("./routes/blogRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const contactRoutes = require("./routes/contactRoutes");
const Category = require("./models/Category");
const slugify = require("slugify");

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://sportsjira.com",
];

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || origin === app.locals.frontendUrl) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());

// Routes
app.use("/api/blogs", blogRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/contacts", contactRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({ message: "Cricket Chronicles API is running 🏏" });
});

let defaultCategoriesInitialized = false;
const initialize = async (runtimeEnv = process.env) => {
  app.locals.frontendUrl = runtimeEnv.FRONTEND_URL || process.env.FRONTEND_URL;
  app.locals.adminApiToken = runtimeEnv.ADMIN_API_TOKEN || process.env.ADMIN_API_TOKEN;

  const mongoUri = runtimeEnv.MONGO_URI || process.env.MONGO_URI;
  if (!mongoUri) throw new Error("MONGO_URI is not configured.");

  const connectionState = mongoose.connection.readyState;
  if (connectionState !== 1) {
    if (connectionState === 0) {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10_000,
        connectTimeoutMS: 10_000,
        maxPoolSize: 5,
        minPoolSize: 0,
      });
    } else if (connectionState === 2) {
      await mongoose.connection.asPromise();
    } else {
      throw new Error("MongoDB connection is currently closing.");
    }

    console.log("✅ MongoDB connected");
  }

  if (!defaultCategoriesInitialized) {
    const defaultCategories = [
      "Match Analysis",
      "News",
      "Player Spotlight",
      "Series Preview",
      "Opinion",
    ];
    await Promise.all(
      defaultCategories.map((name) =>
        Category.updateOne(
          { slug: slugify(name, { lower: true, strict: true }) },
          { $setOnInsert: { name, slug: slugify(name, { lower: true, strict: true }) } },
          { upsert: true }
        )
      )
    );
    defaultCategoriesInitialized = true;
  }

  return true;
};

if (require.main === module) {
  initialize()
    .then(() => app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`)))
    .catch((error) => {
      console.error("❌ MongoDB connection error:", error.message);
      process.exit(1);
    });
}

module.exports = { app, initialize };
