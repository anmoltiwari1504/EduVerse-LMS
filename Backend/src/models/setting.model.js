const mongoose = require("mongoose");

// single document that stores the platform switches from Admin > Settings
const settingSchema = new mongoose.Schema(
    {
        key: { type: String, default: "platform", unique: true },
        allowRegistrations: { type: Boolean, default: true },
        autoApproveInstructors: { type: Boolean, default: false },
        emailNotifications: { type: Boolean, default: true },
        maintenanceMode: { type: Boolean, default: false }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);
