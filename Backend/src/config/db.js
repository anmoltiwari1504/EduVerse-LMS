const dns = require("dns");
const mongoose = require("mongoose");
const Visiter = require("../models/Visiter.model.js");
const logger = require("../utils/logger.js");

// Accounts created before roles existed have no role/status: give them the defaults (idempotent).
const backfillAccounts = async () => {
  const r1 = await Visiter.updateMany({ role: { $exists: false } }, { $set: { role: "student" } });
  const r2 = await Visiter.updateMany({ status: { $exists: false } }, { $set: { status: "active" } });
  const n = (r1.modifiedCount || 0) + (r2.modifiedCount || 0);
  if (n) logger.info({ updated: n }, "Backfilled role/status on existing accounts");
};

const connDB = async () => {

  const uri = String(process.env.MONGODB_CONN_URI || "").trim();
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error("Invalid MONGODB_CONN_URI scheme: expected mongodb:// or mongodb+srv://");
  }

  try {
    // Node's c-ares resolver on Windows can fall back to 127.0.0.1, breaking mongodb+srv:// SRV lookups
    if (dns.getServers().every((s) => s === "127.0.0.1" || s === "::1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
    // fail within 10s when Atlas cannot be reached, instead of mongoose's 30s default
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    logger.info({ host: conn.connection.host }, "Database connection established");
    await backfillAccounts();
  } catch (error) {
    const hint = /bad auth|authentication failed/i.test(error.message)
      ? "Atlas rejected the username/password in MONGODB_CONN_URI (Database Access)"
      : /ENOTFOUND|querySrv|server selection/i.test(error.message)
        ? "Atlas unreachable: check Network Access IP allowlist and the cluster host in MONGODB_CONN_URI"
        : undefined;
    logger.error({ err: error.message, hint }, "Database connection failed");

    if (process.env.NODE_ENV === "production") {
      throw error;
    }


  }
};

module.exports = connDB;
