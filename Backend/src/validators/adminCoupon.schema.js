const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const dateField = z.union([z.null(), z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")]);
const num = (min, max) => z.coerce.number().min(min, `Must be at least ${min}`).max(max, `Must be ${max} or less`);

const couponFields = {
  description: z.string().trim().max(300, "Must be 300 characters or fewer").optional(),
  discountType: z.enum(["fixed", "percentage"]),
  discountValue: num(0, 1000000),
  minPurchase: num(0, 1000000).optional(),
  scope: z.enum(["platform", "course"]).optional(),
  courseId: z.union([z.null(), objectId]).optional(),
  startsAt: dateField.optional(),
  expiresAt: dateField.optional(),
  usageLimit: z.union([z.null(), num(1, 1000000)]).optional(),
};

exports.couponCreate = z.object({
  code: z.string().trim().min(3, "Code must be 3–32 characters").max(32, "Code must be 3–32 characters")
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9_-]{3,32}$/.test(v), "Code may use letters, numbers, - and _ only"),
  ...couponFields,
  discountType: couponFields.discountType,
  discountValue: couponFields.discountValue,
});

// the code is fixed once created; every other field is optional on update
exports.couponUpdate = z.object(couponFields).partial().strict().refine(
  (b) => Object.keys(b).length > 0, "Nothing to update"
);

exports.couponStatus = z.object({ isActive: z.boolean() });

exports.couponPreview = z.object({
  code: z.string().trim().min(1, "Enter a coupon code"),
  courseId: objectId,
});
