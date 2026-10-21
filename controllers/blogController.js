const Blog = require("../models/Blog");
const Category = require("../models/Category");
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

const getAllBlogs = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = { published: true };
    const { category, subcategory } = req.query;

    if (category) {
      const categoryName = category.replace(/-/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { categorySlug: category },
        { category: { $regex: `^${categoryName}$`, $options: "i" } },
      ];
    }
    if (subcategory) {
      filter.subcategorySlug = subcategory;
    }

    const total = await Blog.countDocuments(filter);
    const blogs = await Blog.find(filter)
      .select("title slug excerpt category categorySlug subcategory subcategorySlug tags author coverImage coverImageAlt seoTitle seoDescription canonicalUrl noIndex views createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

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
    const blog = await Blog.findOneAndUpdate(
      { slug: req.params.slug, published: true },
      { $inc: { views: 1 } },
      { new: true }
    );
    if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });
    res.json({ success: true, data: blog });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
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
  createBlog,
  updateBlog,
  deleteBlog,
};
