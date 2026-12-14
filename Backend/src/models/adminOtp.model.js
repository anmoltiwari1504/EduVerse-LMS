const mongoose = require("mongoose");

// One row per admin sign-in attempt. The code itself is never stored, only an HMAC of it.
const adminOtpSchema = new mongoose.Schema(
    {
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        sentTo: { type: String },                 // mailbox the code was delivered to
        codeHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        attempts: { type: Number, default: 0 },          // wrong codes entered
        verifiedAt: { type: Date, default: null },       // code accepted -> password step unlocked
        passwordAttempts: { type: Number, default: 0 },  // wrong passwords after the code step
        consumedAt: { type: Date, default: null },       // finished / invalidated, can never be used again
        ip: { type: String },
        userAgent: { type: String }
    },  
    { timestamps: true }
);

// auto-delete old rows 1 day after they expire (MongoDB TTL index)
adminOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model("AdminOtp", adminOtpSchema);
