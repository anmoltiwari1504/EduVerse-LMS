const mongoose = require("mongoose");
const bcrypt = require('bcrypt');

// NOTE: "Visiter" is the single account collection used for login.
// role   -> student | instructor | admin
// status -> active | pending (instructor waiting for approval) | blocked | rejected

const visiterSchema = new mongoose.Schema(
    {
        firstname: {
            type: String,
            required: true,
            trim: true
        },
        lastname: {
            type: String,
            required: true,
            trim: true
        },
        usermail: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        password: {
            type: String,
            required: true,
            minlength: 5,
            select: false
        },

        // ---- access control ----
        role: {
            type: String,
            enum: ['student', 'instructor', 'admin'],
            default: 'student',
            index: true
        },
        status: {
            type: String,
            enum: ['active', 'pending', 'blocked', 'rejected'],
            default: 'active',
            index: true
        },
        approvedAt: { type: Date },

        // ---- optional profile fields (student Profile page) ----
        userphone: { type: String, trim: true },
        dob: { type: Date },
        collegename: { type: String, trim: true },
        edulevel: { type: String, enum: ['UG', 'PG'] },
        graduationcourse: { type: String, trim: true },
        city: { type: String, trim: true },
        avatar: { type: String },

        // ---- instructor only ----
        expertise: { type: String, trim: true }
    },
    { timestamps: true }
)

visiterSchema.virtual("name").get(function () {
    return `${this.firstname || ""} ${this.lastname || ""}`.trim();
});

// never leak the password hash, even from a freshly created document
visiterSchema.set("toJSON", {
    virtuals: true,
    transform: (doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
    }
});

visiterSchema.pre('save', async function (){
    if (!this.isModified("password")) return;

    this.password = await bcrypt.hash(this.password, 10);
})

visiterSchema.methods.comparePassword = async function (enteredPass){
    return await bcrypt.compare(enteredPass, this.password);
};


module.exports = mongoose.model("Visiter", visiterSchema);
