const Blog = require("../models/Blog");
const Category = require("../models/Category");
const BlogView = require("../models/BlogView");
const crypto = require("crypto");
const slugify = require("slugify");
const { sanitizeArticleHtml } = require("../lib/articleContent");

const editableFields = [
  "title",
  "excerpt",
  "content",
  "category",
  "categorySlug",
  "subcategory",
  "subcategorySlug",
  "tags",
  "author",
  "coverImage",
  "coverImageAlt",
  "published",
  "seoTitle",
  "seoDescription",
  "noIndex",
];

function copyEditableFields(source) {
  const fields = Object.fromEntries(
    editableFields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]])
  );
  if (typeof fields.content === "string") {
    fields.content = sanitizeArticleHtml(fields.content);
  }
  return fields;
}

async function applyTaxonomy(blog, body) {
  if (body.categoryId) {
    const category = await Category.findById(body.categoryId);
    if (!category || category.parent) throw new Error("Select a valid parent category.");

    blog.category = category.name;
    blog.categorySlug = category.slug;
    blog.subcategory = "";
    blog.subcategorySlug = "";

    if (body.subcategoryId) {
      const subcategory = await Category.findOne({ _id: body.subcategoryId, parent: category._id });
      if (!subcategory) throw new Error("Select a subcategory belonging to this category.");
      blog.subcategory = subcategory.name;
      blog.subcategorySlug = subcategory.slug;
    }
  } else if (body.category) {
    blog.categorySlug = body.categorySlug || slugify(body.category, { lower: true, strict: true });
    if (body.subcategory) {
      blog.subcategorySlug =
        body.subcategorySlug || slugify(body.subcategory, { lower: true, strict: true });
    }
  }
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Roughly 200 words per minute; HTML tags add a little noise but keep the estimate close.
const WORDS_PER_MINUTE = 200;

function estimateReadingTime(content) {
  const text = String(content || "").replace(/<[^>]*>/g, " ").trim();
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

const readingTimeExpression = {
  $max: [
    1,
    {
      $ceil: {
        $divide: [
          { $size: { $split: [{ $trim: { input: { $ifNull: ["$content", ""] } } }, " "] } },
          WORDS_PER_MINUTE,
        ],
      },
    },
  ],
};

const listFields = {
  title: 1,
  slug: 1,
  excerpt: 1,
  category: 1,
  categorySlug: 1,
  subcategory: 1,
  subcategorySlug: 1,
  tags: 1,
  author: 1,
  coverImage: 1,
  coverImageAlt: 1,
  seoTitle: 1,
  seoDescription: 1,
  noIndex: 1,
  views: 1,
  createdAt: 1,
  updatedAt: 1,
  readingTime: 1,
};

// GET /api/blogs
// Query: page, limit, category, subcategory, q (search), sort ("latest" | "popular")
const getAllBlogs = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const { category, subcategory } = req.query;
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    const sort = req.query.sort === "popular" ? { views: -1, createdAt: -1 } : { createdAt: -1 };

    const conditions = [{ published: true }];
    if (typeof category === "string" && category) {
      const categoryName = escapeRegex(category.replace(/-/g, " "));
      conditions.push({
        $or: [
          { categorySlug: category.toLowerCase() },
          { category: { $regex: `^${categoryName}$`, $options: "i" } },
        ],
      });
    }
    if (typeof subcategory === "string" && subcategory) {
      conditions.push({ subcategorySlug: subcategory.toLowerCase() });
    }
    if (q) {
      const pattern = { $regex: escapeRegex(q), $options: "i" };
      conditions.push({ $or: [{ title: pattern }, { excerpt: pattern }, { tags: pattern }] });
    }
    const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

    const [total, blogs] = await Promise.all([
      Blog.countDocuments(filter),
      Blog.aggregate([
        { $match: filter },
        { $sort: sort },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $addFields: { readingTime: readingTimeExpression } },
        { $project: listFields },
      ]),
    ]);

    res.json({ success: true, total, page, totalPages: Math.ceil(total / limit), data: blogs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const getAllBlogsForAdmin = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const [blogs, total] = await Promise.all([
      Blog.find().sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      Blog.countDocuments(),
    ]);
    res.json({ success: true, total, page, totalPages: Math.ceil(total / limit), data: blogs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const getBlogByIdForAdmin = async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });
    res.json({ success: true, data: blog });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const getBlogBySlug = async (req, res) => {
  try {
    // Reading an article no longer counts a view: server renders, crawlers and
    // link previews all hit this route. Views are recorded by POST /:slug/view.
    const blog = await Blog.findOne({ slug: req.params.slug, published: true });
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });
    res.json({
      success: true,
      data: { ...blog.toObject(), readingTime: estimateReadingTime(blog.content) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const BOT_PATTERN =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|embedly|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http-client|java\//i;

function visitorFingerprint(req) {
  const ip = req.get("cf-connecting-ip") || req.get("x-forwarded-for")?.split(",")[0].trim() || req.ip || "";
  const userAgent = req.get("user-agent") || "";
  return crypto.createHash("sha256").update(`${ip}|${userAgent}`).digest("hex");
}

// POST /api/blogs/:slug/view
// Called by the reader's browser once the article is on screen. Bots are ignored and
// each visitor counts at most once per article per 30 minutes.
const recordView = async (req, res) => {
  try {
    const userAgent = req.get("user-agent") || "";
    if (!userAgent || BOT_PATTERN.test(userAgent)) {
      return res.json({ success: true, counted: false });
    }

    const blog = await Blog.findOne({ slug: req.params.slug, published: true }).select("_id");
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });

    try {
      await BlogView.create({ blog: blog._id, visitor: visitorFingerprint(req) });
    } catch (err) {
      if (err.code === 11000) return res.json({ success: true, counted: false });
      throw err;
    }

    await Blog.updateOne({ _id: blog._id }, { $inc: { views: 1 } });
    res.json({ success: true, counted: true });
  } catch (err) {
    console.error("Recording a view failed:", err);
    res.status(500).json({ success: false, message: "Unable to record view." });
  }
};

const createBlog = async (req, res) => {
  try {
    const blog = new Blog(copyEditableFields(req.body));
    await applyTaxonomy(blog, req.body);
    await blog.save();
    res.status(201).json({ success: true, data: blog });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const updateBlog = async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });

    Object.assign(blog, copyEditableFields(req.body));
    await applyTaxonomy(blog, req.body);
    await blog.save();
    res.json({ success: true, data: blog });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const deleteBlog = async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });
    res.json({ success: true, message: "Blog deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getAllBlogs,
  getAllBlogsForAdmin,
  getBlogByIdForAdmin,
  getBlogBySlug,
  recordView,
  createBlog,
  updateBlog,
  deleteBlog,
};
