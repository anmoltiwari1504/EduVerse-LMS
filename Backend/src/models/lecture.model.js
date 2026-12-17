const mongoose = require("mongoose");


const lectureSchema = new mongoose.Schema(
    {
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Course',
            required: true
        },
        title: {
            type: String,
            required: true
        },
        videoUrl: {
            type: String
        },
        notes: {
            type: String
        },
        lectureOrder: {
            type: Number
        },
        // section / module the lecture belongs to (additive, defaults to "General")
        section: {
            type: String,
            trim: true,
            maxlength: 100,
            default: "General"
        },
        // free preview lectures can be watched without enrolling
        isFreePreview: {
            type: Boolean,
            default: false
        },
        // name of an uploaded video stored in private-uploads/videos (served through signed URLs only)
        videoFile: {
            type: String
        }
    },
    {
        timestamps: true
    }
);


lectureSchema.index({ courseId: 1, lectureOrder: 1 });

module.exports = mongoose.model(
    "Lecture",
    lectureSchema
);

