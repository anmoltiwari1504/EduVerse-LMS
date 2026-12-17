const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const text = (max, min = 0) => z.string().trim().min(min, min ? `Must be at least ${min} characters` : undefined).max(max, `Must be ${max} characters or fewer`);
const boolish = z.union([z.boolean(), z.enum(["true", "false"])]).transform((v) => v === true || v === "true");
const LEVELS = ["Beginner", "Intermediate", "Advanced"];

// a link must be a full http(s) URL or empty
const link = z.string().trim().max(300).refine((v) => v === "" || /^https?:\/\//i.test(v), "Links must start with http:// or https://");
// course thumbnail: empty, a full http(s) URL, or a file uploaded through this app
const thumbnail = z.string().trim().max(500).refine(
  (v) => v === "" || /^https?:\/\//i.test(v) || v.startsWith("/uploads/thumbnails/"),
  "Thumbnail must be an image link or an uploaded image",
);
const price = z.coerce.number({ message: "Price must be a number" })
  .min(0, "Price cannot be negative")
  .max(100000, "Price is too high")
  .refine((n) => Math.round(n * 100) === n * 100, "Price can have at most 2 decimals");

const courseFields = {
  title: text(120, 3),
  description: text(5000, 10),
  category: text(60, 1),
  level: z.enum(LEVELS, { message: "Level must be Beginner, Intermediate or Advanced" }),
  price,
  duration: z.string().trim().max(40).optional(),
  thumbnail: thumbnail.optional(),
  isPublished: boolish.optional(),
};

// create: title, description, category, level and price are required; new courses start as drafts unless published
const courseCreate = z.object({
  ...courseFields,
  category: text(60, 1).default("General"),
  level: z.enum(LEVELS, { message: "Level must be Beginner, Intermediate or Advanced" }).default("Beginner"),
  isPublished: boolish.default(false),
});
const courseUpdate = z.object(courseFields).partial();

const courseListQuery = z.object({
  status: z.enum(["all", "published", "draft"]).optional(),
  search: text(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const lectureFields = {
  title: text(200, 1),
  section: text(100, 1),
  videoUrl: z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\//i.test(v), "Video link must start with http:// or https://").optional(),
  notes: text(5000).optional(),
  lectureOrder: z.coerce.number().int().min(1).max(10000).optional(),
  isFreePreview: boolish.optional(),
};
const lectureCreate = z.object({ ...lectureFields, section: text(100, 1).default("General") });
const lectureUpdate = z.object(lectureFields).partial();

const lectureReorder = z.object({
  items: z.array(z.object({
    id: objectId,
    section: text(100, 1),
    lectureOrder: z.coerce.number().int().min(1).max(10000),
  })).min(1, "Nothing to reorder").max(1000),
});

const sectionRename = z.object({ from: text(100, 1), to: text(100, 1) });

const assignmentCreate = z.object({
  title: text(200, 1),
  description: text(5000).optional(),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "A valid dueDate is required"),
  maxScore: z.coerce.number().int().min(1, "Max score must be at least 1").max(1000).default(100),
});
const assignmentUpdate = z.object({
  title: text(200, 1).optional(),
  description: text(5000).optional(),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "A valid dueDate is required").optional(),
  maxScore: z.coerce.number().int().min(1).max(1000).optional(),
});

const grade = z.object({
  grade: z.coerce.number({ message: "grade must be a number" }).finite().min(0, "grade must be a non-negative number"),
  feedback: text(2000).optional(),
});

const instructorProfile = z.object({
  firstname: text(60).optional(),
  lastname: text(60).optional(),
  userphone: text(20).optional(),
  city: text(60).optional(),
  expertise: text(1000).optional(),
  bio: text(1000).optional(),
  socialLinks: z.object({
    website: link.optional(),
    linkedin: link.optional(),
    github: link.optional(),
    youtube: link.optional(),
    twitter: link.optional(),
  }).optional(),
});

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD");
const analyticsQuery = z.object({
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  courseId: objectId.optional(),
});

const studentsQuery = z.object({
  courseId: objectId.optional(),
  search: text(100).optional(),
  status: z.enum(["all", "active", "completed"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const assignmentsQuery = z.object({ courseId: objectId.optional() });

module.exports = {
  courseCreate, courseUpdate, courseListQuery,
  lectureCreate, lectureUpdate, lectureReorder, sectionRename,
  assignmentCreate, assignmentUpdate, grade,
  instructorProfile, analyticsQuery, studentsQuery, assignmentsQuery,
};
