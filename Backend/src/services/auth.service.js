const jwt = require("jsonwebtoken");
const Visiter = require("../models/Visiter.model.js");
const AppError = require("../utils/AppError.js");
const { isEmail, pick } = require("../utils/helpers.js");
const { getSettings } = require("../utils/settings.js");
const { logActivity } = require("../utils/activity.js");
const { assertEmailVerified } = require("./emailVerification.service.js");
const { notifyUser } = require("./notification.service.js");

const {
    generateAccessToken,
    generateRefreshToken
} = require("../utils/generateToken.js");

// fields a visitor may set about themselves at sign-up. role/status are decided below, never copied from the body.
const REGISTER_FIELDS = [
    "firstname", "lastname", "usermail", "password",
    "userphone", "dob", "collegename", "edulevel", "graduationcourse", "city", "expertise"
];

const registerVisiter = async (data = {}) => {
    const settings = await getSettings();
    if (!settings.allowRegistrations) {
        throw new AppError("New registrations are currently closed", 403);
    }

    const clean = pick(data, REGISTER_FIELDS);

    if (!clean.firstname || !clean.lastname || !clean.usermail || !clean.password) {
        throw new AppError("firstname, lastname, usermail and password are required", 400);
    }
    if (!isEmail(clean.usermail)) throw new AppError("Enter a valid email address", 400);
    if (String(clean.password).length < 5) throw new AppError("Password must be at least 5 characters", 400);

    clean.usermail = clean.usermail.trim().toLowerCase();

    // the address must have been confirmed with a code sent to it
    assertEmailVerified(data.emailVerificationToken, clean.usermail);

    const visiterExists = await Visiter.findOne({ usermail: clean.usermail });
    if (visiterExists) throw new AppError("User already exists", 409);

    // only student or instructor can self-register. admin accounts are created by seed script / existing admin.
    const wantsInstructor = data.role === "instructor";
    clean.role = wantsInstructor ? "instructor" : "student";
    clean.status = wantsInstructor && !settings.autoApproveInstructors ? "pending" : "active";
    if (clean.role === "instructor" && clean.status === "active") clean.approvedAt = new Date();

    const visiter = await Visiter.create(clean);

    if (visiter.role === "instructor" && visiter.status === "pending") {
        logActivity("instructor_applied", `${visiter.name} applied as an instructor`, "amber", visiter._id);
        // no tokens until an admin approves the application
        return { visiter: visiter.toJSON(), pendingApproval: true };
    }

    logActivity("signup", `${visiter.name} joined as a ${visiter.role}`, "green", visiter._id);
    notifyUser(visiter._id, {
        type: "welcome",
        title: "Welcome to EduVerse",
        message: "Your account is ready. Browse the catalogue and start your first course.",
        link: "/courses",
    });

    return {
        accessToken: generateAccessToken(visiter),
        refreshToken: generateRefreshToken(visiter),
        visiter: visiter.toJSON()
    };
};

const loginVisiter = async ({ usermail, password } = {}) => {
    if (!usermail || !password) throw new AppError("usermail and password are required", 400);

    const visiter = await Visiter.findOne({ usermail: String(usermail).trim().toLowerCase() }).select("+password");

    // Admins must use the OTP portal (/api/v1/admin-auth). Answering exactly like an unknown email means
    // this public form can neither be used to bypass the OTP nor to find out which emails are admins.
    if (!visiter || visiter.role === "admin") {
        return "User Not Found";
    }

    const isMatch = await visiter.comparePassword(password);

    if (!isMatch) {
        throw new AppError("Invalid credentials", 401);
    }

    if (visiter.status === "blocked") throw new AppError("Your account has been blocked by the admin", 403);
    if (visiter.status === "pending") throw new AppError("Your instructor account is waiting for admin approval", 403);
    if (visiter.status === "rejected") throw new AppError("Your instructor application was not approved", 403);

    const settings = await getSettings();
    if (settings.maintenanceMode && visiter.role !== "admin") {
        throw new AppError("The platform is under maintenance. Please try again later.", 503, "MAINTENANCE");
    }

    return {
        accessToken: generateAccessToken(visiter),
        refreshToken: generateRefreshToken(visiter),
        visiter: visiter.toJSON()
    };
};

// exchange a valid refresh token (cookie) for a new access token
const refreshAccess = async (refreshToken) => {
    if (!refreshToken) throw new AppError("No refresh token", 401, "NO_REFRESH");

    let decoded;
    try {
        decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
        throw new AppError("Session expired, please log in again", 401, "REFRESH_INVALID");
    }

    const visiter = await Visiter.findById(decoded.id);
    if (!visiter || visiter.status !== "active") {
        throw new AppError("Session expired, please log in again", 401, "REFRESH_INVALID");
    }

    return { accessToken: generateAccessToken(visiter), visiter: visiter.toJSON() };
};

module.exports = {
    registerVisiter, loginVisiter, refreshAccess
}
