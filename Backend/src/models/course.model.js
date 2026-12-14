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
        isPublished: {
            type: Boolean,
            default: true,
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
