const mongoose = require("mongoose");

const enrolledUserSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Visiter",
            required: true,
            index: true
        },
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
            index: true
        },
        status: {
            type: String,
            enum: [
                "pending",
                "active",
                "cancelled",
                "completed"
            ],
            default: "active"
        },
        // price paid at the time of enrollment (used for revenue stats)
        amount: {
            type: Number,
            default: 0
        },
        // Razorpay payment tracking
        razorpayOrderId: { type: String },
        razorpayPaymentId: { type: String },
        // progress is NOT stored; it is computed from this list vs. the course lectures
        completedLectures: [
            {
                _id: false,
                lectureId: { type: mongoose.Schema.Types.ObjectId, ref: "Lecture" },
                completedAt: { type: Date, default: Date.now }
            }
        ],
        lastAccessedAt: { type: Date },
        completedAt: { type: Date }
    },{
        timestamps: true
    }
)

// one enrollment per student per course
enrolledUserSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model(
    "EnrolledUser",
    enrolledUserSchema
);
