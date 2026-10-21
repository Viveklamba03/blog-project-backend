const Blog = require("../models/Blog");
const Category = require("../models/Category");
const slugify = require("slugify");

const categoryFields = (body) => ({
  name: body.name,
  description: body.description || "",
  seoTitle: body.seoTitle || "",
  seoDescription: body.seoDescription || "",
});

const listCategories = async (_req, res) => {
  try {
    const categories = await Category.find().populate("parent", "name slug").sort({ name: 1 });
    res.json({ success: true, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const createCategory = async (req, res) => {
  try {
    const parent = req.body.parentId ? await Category.findById(req.body.parentId) : null;
    if (req.body.parentId && (!parent || parent.parent)) {
      return res.status(400).json({ success: false, message: "Subcategories must belong to a top-level category." });
    }
    const category = await Category.create({ ...categoryFields(req.body), parent: parent?._id || null });
    res.status(201).json({ success: true, data: category });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const updateCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: "Category not found." });

    const previousName = category.name;
    const previousSlug = category.slug;
    Object.assign(category, categoryFields(req.body));
    category.slug = slugify(category.name, { lower: true, strict: true });
    await category.save();

    const blogFilter = category.parent
      ? { $or: [{ subcategory: previousName }, { subcategorySlug: previousSlug }] }
      : { $or: [{ category: previousName }, { categorySlug: previousSlug }] };
    const blogUpdate = category.parent
      ? { subcategory: category.name, subcategorySlug: category.slug }
      : { category: category.name, categorySlug: category.slug };
    await Blog.updateMany(blogFilter, blogUpdate);

    res.json({ success: true, data: category });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: "Category not found." });

    const hasChildren = await Category.exists({ parent: category._id });
    const blogFilter = category.parent
      ? { $or: [{ subcategory: category.name }, { subcategorySlug: category.slug }] }
      : { $or: [{ category: category.name }, { categorySlug: category.slug }] };
    const hasBlogs = await Blog.exists(blogFilter);
    if (hasChildren || hasBlogs) {
      return res.status(409).json({
        success: false,
        message: hasChildren
          ? "Move or delete its subcategories before deleting this category."
          : "Reassign or delete its articles before deleting this category.",
      });
    }

    await category.deleteOne();
    res.json({ success: true, message: "Category deleted successfully." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
