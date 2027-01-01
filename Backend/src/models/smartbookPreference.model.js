const mongoose = require("mongoose");

// One preferences document per student (customisation for SmartBook).
const hex = { type: String, match: /^#[0-9a-f]{6}$/i };
const smartbookPreferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, unique: true },
    theme: { type: String, enum: ["dark", "light"], default: "dark" },
    fontFamily: { type: String, enum: ["sans", "serif", "mono"], default: "sans" },
    fontSize: { type: Number, enum: [14, 16, 18, 20], default: 16 },
    pageBackground: { type: String, enum: ["cream", "white", "midnight"], default: "cream" },
    textColor: { ...hex, default: "#1f2937" },
    highlightColor: { ...hex, default: "#fef08a" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SmartbookPreference", smartbookPreferenceSchema);
