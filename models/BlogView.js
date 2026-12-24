const mongoose = require("mongoose");

// One row per (article, visitor) inside the dedupe window. MongoDB's TTL monitor
// removes rows after VIEW_WINDOW_SECONDS, after which the same visitor counts again.
const VIEW_WINDOW_SECONDS = 30 * 60;

const blogViewSchema = new mongoose.Schema({
  blog: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", required: true },
  visitor: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: VIEW_WINDOW_SECONDS },
});

blogViewSchema.index({ blog: 1, visitor: 1 }, { unique: true });

module.exports = mongoose.model("BlogView", blogViewSchema);
module.exports.VIEW_WINDOW_SECONDS = VIEW_WINDOW_SECONDS;
