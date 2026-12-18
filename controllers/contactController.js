const Contact = require("../models/Contact");

const submitContact = async (req, res) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: "Submission must be a JSON object." });
  }

  try {
    const { name, email, phone, subject, message } = req.body;
    const contact = await Contact.create({ name, email, phone, subject, message });
    res.status(201).json({
      success: true,
      message: "Your message has been received.",
      id: contact._id,
    });
  } catch (err) {
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ success: false, message: err.message });
    }

    console.error("Contact submission failed:", err);
    res.status(500).json({ success: false, message: "Unable to submit your message right now." });
  }
};

const listContactsForAdmin = async (req, res) => {
  const parsedPage = Number.parseInt(req.query.page, 10);
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Math.min(100, Math.max(1, parsedLimit || 20));
  const skip = (page - 1) * limit;

  try {
    const [contacts, total] = await Promise.all([
      Contact.find()
        .select("name email phone subject message status createdAt updatedAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      Contact.countDocuments(),
    ]);

    res.json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: contacts,
    });
  } catch (err) {
    console.error("Admin contact listing failed:", err);
    res.status(500).json({ success: false, message: "Unable to retrieve contact submissions." });
  }
};

module.exports = { submitContact, listContactsForAdmin };
