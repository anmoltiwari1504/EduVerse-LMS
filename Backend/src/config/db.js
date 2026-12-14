const mongoose = require("mongoose");
const Visiter = require("../models/Visiter.model.js");

// Accounts created before roles existed have no role/status: give them the defaults (idempotent).
const backfillAccounts = async () => {
  const r1 = await Visiter.updateMany({ role: { $exists: false } }, { $set: { role: "student" } });
  const r2 = await Visiter.updateMany({ status: { $exists: false } }, { $set: { status: "active" } });
  const n = (r1.modifiedCount || 0) + (r2.modifiedCount || 0);
  if (n) console.log(`Backfilled role/status on ${n} existing account field(s)`);
};

const connDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_CONN_URI);
    console.log(`Database Connection Established at ${conn.connection.host}`);
    await backfillAccounts();
  } catch (error) {
    console.log(`Database Connection Failed! \n following is the error : \n ${error}`);
  }
};

module.exports = connDB;
