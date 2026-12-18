const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const { submitContact, listContactsForAdmin } = require("../controllers/contactController");

const router = express.Router();

router.post("/", submitContact);
router.get("/admin", requireAdmin, listContactsForAdmin);

module.exports = router;
