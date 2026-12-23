const mongooseModule = require("mongoose/index.js");
const mongoose = mongooseModule.default?.connect
  ? mongooseModule.default
  : mongooseModule.mongoose || mongooseModule;
const slugify = require("slugify");

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    excerpt: {
      type: String,
      required: [true, "Excerpt is required"],
      maxlength: [500, "Excerpt cannot exceed 500 characters"],
    },
    content: {
      type: String,
      required: [true, "Content is required"],
    },
    category: { type: String, trim: true, required: true, default: "News" },
    categorySlug: { type: String, trim: true, lowercase: true, index: true },
    subcategory: { type: String, trim: true, default: "" },
    subcategorySlug: { type: String, trim: true, lowercase: true, default: "" },
    tags: [{ type: String, trim: true }],
    author: {
      type: String,
      required: true,
      default: "Cricket Chronicles",
    },
    coverImage: {
      type: String,
      default: "",
    },
    coverImageAlt: { type: String, trim: true, maxlength: 250, default: "" },
    seoTitle: { type: String, trim: true, maxlength: 70, default: "" },
    seoDescription: { type: String, trim: true, maxlength: 160, default: "" },
    noIndex: { type: Boolean, default: false },
    published: {
      type: Boolean,
      default: true,
    },
    views: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Keep every saved article slug derived from its title and unique across articles.
blogSchema.pre("validate", async function () {
  const baseSlug = slugify(this.title || "", { lower: true, strict: true }) || "article";
  let candidate = baseSlug;
  let suffix = 2;

  while (await this.constructor.exists({ slug: candidate, _id: { $ne: this._id } })) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  this.slug = candidate;

  if (this.isModified("category") && !this.categorySlug) {
    this.categorySlug = slugify(this.category, { lower: true, strict: true });
  }
  if (this.isModified("subcategory") && this.subcategory && !this.subcategorySlug) {
    this.subcategorySlug = slugify(this.subcategory, { lower: true, strict: true });
  }
});

module.exports = mongoose.model("Blog", blogSchema);