const mongoose = require("mongoose");

// One row per verification code. The code itself is never stored, only an HMAC of it.
const emailOtpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },          // wrong codes entered for this row
    consumedAt: { type: Date, default: null },       // used or replaced, can never be used again
    ip: { type: String },
  },
  { timestamps: true }
);

// auto-delete old rows 1 day after they expire
emailOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model("EmailOtp", emailOtpSchema);
