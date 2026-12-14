const express = require("express");
const router = express.Router();

const instructor = require("../controllers/instructor.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");

// ---- public: "Start Teaching Today" application ----
router.post("/apply", instructor.apply);

// ---- instructor only ----
router.use(protect, authorizeRoles("instructor"));

router.get("/me", instructor.getMe);
router.put("/profile", instructor.updateProfile);
router.get("/courses", instructor.getCourses);

module.exports = router;
