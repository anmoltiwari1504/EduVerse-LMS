const mongoose = require("mongoose");

// feed shown in the admin dashboard "Recent activity"
const activitySchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ["signup", "instructor_applied", "instructor_approved", "instructor_rejected",
                   "user_blocked", "user_unblocked", "enrollment", "course_created",
                   "course_published", "course_unpublished", "certificate"],
            required: true
        },
        text: { type: String, required: true },
        // dot colour hint for the UI: green | amber | red | indigo
        tone: { type: String, enum: ["green", "amber", "red", "indigo"], default: "indigo" },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" }
    },
    { timestamps: true }
);

activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model("Activity", activitySchema);
