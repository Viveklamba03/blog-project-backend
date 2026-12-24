const mongoose = require("mongoose");

const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: [254, "Email cannot exceed 254 characters"],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email address"],
    },
    source: {
      type: String,
      trim: true,
      maxlength: [50, "Source cannot exceed 50 characters"],
      default: "website",
    },
    status: {
      type: String,
      enum: ["active", "unsubscribed"],
      default: "active",
    },
  },
  { timestamps: true }
);

subscriberSchema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model("Subscriber", subscriberSchema);
