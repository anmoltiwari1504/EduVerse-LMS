const { z } = require("zod");

const objectId = z.string({ error: "Invalid id" }).regex(/^[a-f\d]{24}$/i, "Invalid id");

const positionSchema = z.object({
  seconds: z.number({ error: "seconds must be a number" }).min(0, "seconds cannot be negative").max(864000),
  duration: z.number().min(0).max(864000).optional().default(0),
});

const noteSchema = z.object({
  content: z.string({ error: "Note text is required" }).trim()
    .min(1, "Note cannot be empty").max(5000, "Note is too long (max 5000 characters)"),
});

const bookmarkSchema = z.object({
  courseId: objectId,
  lectureId: objectId.optional(),
});

const reviewSchema = z.object({
  rating: z.number({ error: "Choose a rating from 1 to 5" }).int("Rating must be a whole number").min(1, "Choose a rating from 1 to 5").max(5, "Choose a rating from 1 to 5"),
  comment: z.string().trim().max(1000, "Review is too long (max 1000 characters)").optional().default(""),
});

const resourceMetaSchema = z.object({
  title: z.string({ error: "Title is required" }).trim().min(1, "Title is required").max(120, "Title is too long (max 120 characters)"),
  description: z.string().trim().max(500, "Description is too long (max 500 characters)").optional().default(""),
});

module.exports = { objectId, positionSchema, noteSchema, bookmarkSchema, reviewSchema, resourceMetaSchema };
