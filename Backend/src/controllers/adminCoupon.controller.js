const Coupon = require("../models/coupon.model");
const Course = require("../models/course.model");
const AppError = require("../utils/AppError");
const { recordAudit, diffFields } = require("../utils/audit");
const { assertId, escapeRegex, pick, parsePagination, pageMeta } = require("../utils/helpers");
const { CODE_RE, normalizeCode, checkCouponRules, evaluateCoupon, couponStatus } = require("../services/coupon.service");

const FIELDS = [
  "description", "discountType", "discountValue", "minPurchase", "scope",
  "courseId", "startsAt", "expiresAt", "usageLimit",
];
// changing these after a coupon was used would change what past buyers were charged
const LOCKED_WHEN_USED = ["discountType", "discountValue", "scope", "courseId", "minPurchase"];

const toDate = (v) => (v === null || v === undefined || v === "" ? null : new Date(v));

const normalizeDates = (data) => {
  for (const k of ["startsAt", "expiresAt"]) {
    if (data[k] !== undefined) data[k] = toDate(data[k]);
  }
  if (data.courseId === null || data.courseId === "") data.courseId = undefined;
  return data;
};

const presentCoupon = (c, courseTitles = new Map()) => ({
  id: c._id,
  code: c.code,
  description: c.description,
  discountType: c.discountType,
  discountValue: c.discountValue,
  minPurchase: c.minPurchase,
  scope: c.scope,
  courseId: c.courseId || null,
  courseTitle: c.courseId ? courseTitles.get(String(c.courseId)) || null : null,
  startsAt: c.startsAt || null,
  expiresAt: c.expiresAt || null,
  usageLimit: c.usageLimit ?? null,
  usageCount: c.usageCount || 0,
  isActive: c.isActive,
  status: couponStatus(c),
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

const courseTitlesFor = async (coupons) => {
  const ids = [...new Set(coupons.filter((c) => c.courseId).map((c) => String(c.courseId)))];
  if (!ids.length) return new Map();
  const rows = await Course.find({ _id: { $in: ids } }).select("title").lean();
  return new Map(rows.map((r) => [String(r._id), r.title]));
};

const findCoupon = async (id) => {
  assertId(id, "coupon id");
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new AppError("Coupon not found", 404);
  return coupon;
};

const ensureCourseExists = async (courseId) => {
  if (courseId && !(await Course.exists({ _id: courseId }))) throw new AppError("Course not found", 404);
};

// GET /admin/coupons?search=&status=&scope=&page=&limit=
exports.listCoupons = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 20);
    const filter = {};
    if (req.query.search) {
      filter.code = new RegExp(escapeRegex(String(req.query.search).trim().toUpperCase()));
    }
    if (["platform", "course"].includes(req.query.scope)) filter.scope = req.query.scope;
    const now = new Date();
    if (req.query.status === "disabled") filter.isActive = false;
    if (req.query.status === "expired") filter.expiresAt = { $lt: now };
    if (req.query.status === "active") {
      filter.isActive = true;
      filter.$or = [{ expiresAt: null }, { expiresAt: { $gte: now } }];
    }

    const [coupons, total] = await Promise.all([
      Coupon.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
      Coupon.countDocuments(filter),
    ]);
    const titles = await courseTitlesFor(coupons);

    res.status(200).json({ success: true, ...pageMeta(total, paging), coupons: coupons.map((c) => presentCoupon(c, titles)) });
  } catch (error) {
    next(error);
  }
};

exports.getCoupon = async (req, res, next) => {
  try {
    const coupon = await findCoupon(req.params.id);
    const titles = await courseTitlesFor([coupon]);
    res.status(200).json({ success: true, coupon: presentCoupon(coupon, titles) });
  } catch (error) {
    next(error);
  }
};

exports.createCoupon = async (req, res, next) => {
  try {
    const body = req.body;
    if (!CODE_RE.test(normalizeCode(body.code))) throw new AppError("Invalid coupon code", 400);
    const data = normalizeDates({ ...pick(body, FIELDS), code: normalizeCode(body.code) });
    data.scope = data.scope || "platform";
    data.minPurchase = data.minPurchase ?? 0;
    data.usageLimit = data.usageLimit ?? null;
    if (data.description === undefined) data.description = "";
    checkCouponRules(data);
    await ensureCourseExists(data.courseId);

    if (await Coupon.exists({ code: data.code })) throw new AppError("A coupon with this code already exists", 409);

    const coupon = await Coupon.create({ ...data, isActive: true, createdBy: req.user._id, updatedBy: req.user._id });
    await recordAudit(req, {
      action: "coupon.created", resourceType: "coupon", resourceId: coupon._id,
      summary: `Created coupon ${coupon.code}`,
      details: { code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue, scope: coupon.scope },
    });

    const titles = await courseTitlesFor([coupon]);
    res.status(201).json({ success: true, message: "Coupon created", coupon: presentCoupon(coupon, titles) });
  } catch (error) {
    next(error);
  }
};

exports.updateCoupon = async (req, res, next) => {
  try {
    const coupon = await findCoupon(req.params.id);
    const data = normalizeDates(pick(req.body, FIELDS));
    // switching a coupon to platform-wide clears its course unless the request says otherwise
    if (data.scope === "platform" && data.courseId === undefined) data.courseId = null;

    const merged = {
      discountType: data.discountType ?? coupon.discountType,
      discountValue: data.discountValue ?? coupon.discountValue,
      minPurchase: data.minPurchase ?? coupon.minPurchase,
      scope: data.scope ?? coupon.scope,
      courseId: data.courseId !== undefined ? data.courseId : coupon.courseId,
      startsAt: data.startsAt !== undefined ? data.startsAt : coupon.startsAt,
      expiresAt: data.expiresAt !== undefined ? data.expiresAt : coupon.expiresAt,
      usageLimit: data.usageLimit !== undefined ? data.usageLimit : coupon.usageLimit,
    };
    checkCouponRules(merged);

    if (coupon.usageCount > 0) {
      const changedLocked = LOCKED_WHEN_USED.filter((k) => data[k] !== undefined && String(data[k] ?? "") !== String(coupon[k] ?? ""));
      if (changedLocked.length) {
        throw new AppError(`This coupon has been used ${coupon.usageCount} time(s); ${changedLocked.join(", ")} cannot be changed. Disable it and create a new coupon instead.`, 409);
      }
    }
    if (merged.usageLimit != null && merged.usageLimit < coupon.usageCount) {
      throw new AppError(`Usage limit cannot be below the ${coupon.usageCount} use(s) already recorded`, 400);
    }
    await ensureCourseExists(merged.courseId);

    const before = coupon.toObject();
    coupon.set({ ...data, courseId: merged.courseId ?? null, updatedBy: req.user._id });
    await coupon.save();

    const changes = diffFields(before, coupon.toObject(), [...FIELDS]);
    if (Object.keys(changes).length) {
      await recordAudit(req, {
        action: "coupon.updated", resourceType: "coupon", resourceId: coupon._id,
        summary: `Updated coupon ${coupon.code}`, details: { changes },
      });
    }

    const titles = await courseTitlesFor([coupon]);
    res.status(200).json({ success: true, message: "Coupon updated", coupon: presentCoupon(coupon, titles) });
  } catch (error) {
    next(error);
  }
};

// PATCH /admin/coupons/:id/status  { isActive }
exports.setCouponStatus = async (req, res, next) => {
  try {
    const coupon = await findCoupon(req.params.id);
    const isActive = req.body.isActive;
    if (coupon.isActive !== isActive) {
      coupon.isActive = isActive;
      coupon.updatedBy = req.user._id;
      await coupon.save();
      await recordAudit(req, {
        action: isActive ? "coupon.enabled" : "coupon.disabled", resourceType: "coupon", resourceId: coupon._id,
        summary: `${isActive ? "Enabled" : "Disabled"} coupon ${coupon.code}`,
      });
    }
    const titles = await courseTitlesFor([coupon]);
    res.status(200).json({ success: true, message: isActive ? "Coupon enabled" : "Coupon disabled", coupon: presentCoupon(coupon, titles) });
  } catch (error) {
    next(error);
  }
};

// Deleting is allowed only for coupons nobody has used; used coupons are disabled instead, so history stays intact.
exports.deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await findCoupon(req.params.id);
    if (coupon.usageCount > 0) {
      throw new AppError("This coupon has been used and cannot be deleted. Disable it instead.", 409);
    }
    const code = coupon.code;
    await coupon.deleteOne();
    await recordAudit(req, {
      action: "coupon.deleted", resourceType: "coupon", resourceId: req.params.id,
      summary: `Deleted coupon ${code}`, details: { code },
    });
    res.status(200).json({ success: true, message: "Coupon deleted" });
  } catch (error) {
    next(error);
  }
};

// POST /admin/coupons/preview  { code, courseId }  — shows what a code would do; never redeems it
exports.previewCoupon = async (req, res, next) => {
  try {
    const { courseId } = req.body;
    const course = await Course.findById(courseId).select("title price").lean();
    if (!course) throw new AppError("Course not found", 404);
    const coupon = await Coupon.findOne({ code: normalizeCode(req.body.code) });
    const result = evaluateCoupon(coupon, { price: course.price, courseId });
    res.status(200).json({
      success: true,
      course: { id: course._id, title: course.title, price: Number(course.price) || 0 },
      code: normalizeCode(req.body.code),
      result,
    });
  } catch (error) {
    next(error);
  }
};
