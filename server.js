const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const blogRoutes = require("./routes/blogRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const contactRoutes = require("./routes/contactRoutes");
const subscriberRoutes = require("./routes/subscriberRoutes");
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
app.use("/api/subscribers", subscriberRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({ message: "Cricket Chronicles API is running 🏏" });
});

const initializeBackend = async (runtimeEnv = process.env) => {
  app.locals.frontendUrl = runtimeEnv.FRONTEND_URL || process.env.FRONTEND_URL;
  app.locals.adminApiToken = runtimeEnv.ADMIN_API_TOKEN || process.env.ADMIN_API_TOKEN;

  const mongoUri = runtimeEnv.MONGO_URI || process.env.MONGO_URI;
  if (!mongoUri) throw new Error("MONGO_URI is not configured.");

  // A recreated Durable Object can reuse this module, leaving Mongoose attached to
  // a client whose sockets died with the previous object. Always start fresh.
  const staleClient = mongoose.connection.client;
  if (staleClient) {
    staleClient.removeAllListeners();
    mongoose.connection.readyState = mongoose.STATES.disconnected;
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 5,
    minPoolSize: 0,
  });
  console.log("✅ MongoDB connected");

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

  return true;
};

if (require.main === module) {
  initializeBackend()
    .then(() => app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`)))
    .catch((error) => {
      console.error("❌ MongoDB connection error:", error.message);
      process.exit(1);
    });
}

module.exports = { app, initializeBackend };
