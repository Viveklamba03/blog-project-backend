const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const { subscribe, listSubscribersForAdmin } = require("../controllers/subscriberController");

const router = express.Router();

router.post("/", subscribe);
router.get("/admin", requireAdmin, listSubscribersForAdmin);

module.exports = router;
