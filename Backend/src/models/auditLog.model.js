const mongoose = require("mongoose");

// Append-only record of administrative actions. Entries are written once and never changed or removed.
const IMMUTABLE_OPS = [
  "updateOne", "updateMany", "findOneAndUpdate", "findOneAndDelete",
  "findOneAndReplace", "replaceOne", "deleteOne", "deleteMany",
];

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
    actorName: { type: String, default: "", maxlength: 200 },
    action: { type: String, required: true, index: true, maxlength: 80 },
    resourceType: { type: String, required: true, index: true, maxlength: 40 },
    resourceId: { type: String, default: "", index: true, maxlength: 40 },
    summary: { type: String, default: "", maxlength: 500 },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "", maxlength: 64 },
  },
  { timestamps: true, versionKey: false }
);

auditLogSchema.index({ createdAt: -1 });

// Mongoose 9 hooks do not receive next(); throwing rejects the operation.
auditLogSchema.pre("save", function () {
  if (!this.isNew) throw new Error("Audit logs cannot be modified");
});
IMMUTABLE_OPS.forEach((op) => {
  auditLogSchema.pre(op, function () {
    throw new Error("Audit logs cannot be modified or deleted");
  });
});

module.exports = mongoose.model("AuditLog", auditLogSchema);
