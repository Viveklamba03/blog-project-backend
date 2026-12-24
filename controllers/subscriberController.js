const Subscriber = require("../models/Subscriber");

// POST /api/subscribers  { email, source? }
// Responds the same way for new and existing addresses so the endpoint
// cannot be used to check whether someone is already subscribed.
const subscribe = async (req, res) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: "Submission must be a JSON object." });
  }

  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const source = typeof req.body.source === "string" ? req.body.source.trim().slice(0, 50) : "website";

  try {
    const candidate = new Subscriber({ email, source });
    await candidate.validate();

    await Subscriber.updateOne(
      { email },
      { $setOnInsert: { email, source }, $set: { status: "active" } },
      { upsert: true }
    );

    res.status(201).json({ success: true, message: "You're subscribed to the SportsJira briefing." });
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }
    if (err.code === 11000) {
      return res.status(201).json({ success: true, message: "You're subscribed to the SportsJira briefing." });
    }

    console.error("Newsletter subscription failed:", err);
    res.status(500).json({ success: false, message: "Unable to subscribe right now." });
  }
};

// GET /api/subscribers/admin?page&limit
const listSubscribersForAdmin = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));

  try {
    const [subscribers, total] = await Promise.all([
      Subscriber.find()
        .select("email source status createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Subscriber.countDocuments(),
    ]);

    res.json({ success: true, total, page, limit, totalPages: Math.ceil(total / limit), data: subscribers });
  } catch (err) {
    console.error("Admin subscriber listing failed:", err);
    res.status(500).json({ success: false, message: "Unable to retrieve subscribers." });
  }
};

module.exports = { subscribe, listSubscribersForAdmin };
