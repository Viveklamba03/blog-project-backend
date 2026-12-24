const express = require("express");
const router = express.Router();
const {
  getAllBlogs,
  getAllBlogsForAdmin,
  getBlogByIdForAdmin,
  getBlogBySlug,
  recordView,
  createBlog,
  updateBlog,
  deleteBlog,
} = require("../controllers/blogController");
const requireAdmin = require("../middleware/requireAdmin");

// Public read routes
router.get("/", getAllBlogs);           // GET  /api/blogs

// Admin routes are protected by the server-side frontend proxy.
router.get("/admin", requireAdmin, getAllBlogsForAdmin);
router.get("/admin/:id", requireAdmin, getBlogByIdForAdmin);
router.post("/", requireAdmin, createBlog);
router.put("/:id", requireAdmin, updateBlog);
router.delete("/:id", requireAdmin, deleteBlog);

router.get("/:slug", getBlogBySlug);
router.post("/:slug/view", recordView); // POST /api/blogs/india-vs-australia/view    // GET  /api/blogs/india-vs-australia

module.exports = router;