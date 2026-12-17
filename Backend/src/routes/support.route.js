const express = require("express");
const router = express.Router();

const support = require("../controllers/support.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { validateBody } = require("../middlewares/validate.middleware");
const { ticketCreate, ticketReply } = require("../validators/phase5.schema");

// students and instructors open tickets; each sees only their own
router.use(protect, authorizeRoles("student", "instructor"));

router.get("/tickets", support.listMyTickets);
router.post("/tickets", validateBody(ticketCreate), support.createTicket);
router.get("/tickets/:id", support.getMyTicket);
router.post("/tickets/:id/messages", validateBody(ticketReply), support.replyToMyTicket);
router.post("/tickets/:id/close", support.closeMyTicket);

module.exports = router;
