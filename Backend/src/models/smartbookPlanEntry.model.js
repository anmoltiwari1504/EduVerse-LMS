const mongoose = require("mongoose");

// A planner item for one calendar day (study session or goal). `date` is a YYYY-MM-DD string,
// so day ranges can be compared as plain strings.
const smartbookPlanEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subject: { type: String, default: "", trim: true, maxlength: 80 },
    plannedMinutes: { type: Number, default: 0, min: 0, max: 1440 },
    doneMinutes: { type: Number, default: 0, min: 0, max: 1440 },
    done: { type: Boolean, default: false },
  },
  { timestamps: true }
);

smartbookPlanEntrySchema.index({ userId: 1, date: 1 });

module.exports = mongoose.model("SmartbookPlanEntry", smartbookPlanEntrySchema);
