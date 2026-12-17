const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },
        // url friendly id, matches the frontend route /course/:slug
        slug: {
            type: String,
            unique: true,
            sparse: true,
            index: true
        },
        description: {
            type: String,
            required: true
        },
        thumbnail: {
            type: String,
            default: ""
        },
        // instructor display name (kept as string for compatibility)
        instructor: {
            type: String,
            required: true,
            trim: true
        },
        // optional link to the instructor account
        instructorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Visiter",
            index: true
        },
        category: {
            type: String,
            default: "General",
            trim: true,
            index: true
        },
        level: {
            type: String,
            enum: ["Beginner", "Intermediate", "Advanced"],
            default: "Beginner"
        },
        price: {
            type: Number,
            default: 2999,
            min: 0
        },
        duration: {
            type: String
        },
        // rating summary, recalculated from CourseReview after every review change (additive, defaults to 0)
        ratingsAverage: { type: Number, default: 0, min: 0, max: 5 },
        ratingsCount: { type: Number, default: 0, min: 0 },
        isPublished: {
            type: Boolean,
            default: true,
            index: true
        },
        // set by platform moderation; a suspended course cannot be published by its instructor or an admin
        moderationStatus: {
            type: String,
            enum: ["active", "suspended"],
            default: "active",
            index: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "Course",
    courseSchema
)
