const Setting = require("../models/setting.model");

const FIELDS = ["allowRegistrations", "autoApproveInstructors", "emailNotifications", "maintenanceMode"];

let cache = null;
let cachedAt = 0;
const TTL = 15 * 1000;

const getSettings = async () => {
  if (cache && Date.now() - cachedAt < TTL) return cache;

  let doc = await Setting.findOne({ key: "platform" });
  if (!doc) doc = await Setting.create({ key: "platform" });

  cache = doc.toObject();
  cachedAt = Date.now();
  return cache;
};

const updateSettings = async (data = {}) => {
  const update = {};
  for (const f of FIELDS) {
    if (typeof data[f] === "boolean") update[f] = data[f];
  }

  const doc = await Setting.findOneAndUpdate(
    { key: "platform" },
    { $set: update, $setOnInsert: { key: "platform" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  cache = doc.toObject();
  cachedAt = Date.now();
  return cache;
};

module.exports = { getSettings, updateSettings, FIELDS };
