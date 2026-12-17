const jwt = require("jsonwebtoken");
const Visiter = require("../models/Visiter.model.js");
const AdminSession = require("../models/adminSession.model.js");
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
    if (String(clean.password).length < 8) throw new AppError("Password must be at least 8 characters", 400);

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

    const extra = {};
    if (visiter.role === "admin" && decoded.sid) {
        const session = await AdminSession.findOne({ sessionId: decoded.sid, adminId: visiter._id });
        if (!session || session.revokedAt || session.expiresAt < new Date()) {
            throw new AppError("Admin session expired, please log in again", 401, "REFRESH_INVALID");
        }
        extra.sid = decoded.sid;
    }

    return { accessToken: generateAccessToken(visiter, extra), visiter: visiter.toJSON() };
};

const verifyGoogleToken = async (credential) => {
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!resp.ok) {
        throw new AppError("Google sign-in failed. Please try again.", 401, "GOOGLE_TOKEN_INVALID");
    }
    const payload = await resp.json();
    const verified = payload.email_verified === true || payload.email_verified === "true";
    if (!payload.email || !verified) {
        throw new AppError("Your Google email is not verified.", 401, "GOOGLE_EMAIL_UNVERIFIED");
    }
    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
        throw new AppError("Google token audience mismatch.", 401, "GOOGLE_AUD_MISMATCH");
    }
    return payload;
};

const loginOrRegisterWithGoogle = async ({ credential, role } = {}) => {
    if (!credential) throw new AppError("Google credential is required", 400);

    const payload = await verifyGoogleToken(credential);
    const email = String(payload.email).trim().toLowerCase();

    let visiter = await Visiter.findOne({ usermail: email });
    const settings = await getSettings();

    if (visiter) {
        if (visiter.role === "admin") {
            throw new AppError("Administrators must sign in through the admin portal.", 403);
        }
        if (visiter.status === "blocked") throw new AppError("Your account has been blocked by the admin", 403);
        if (visiter.status === "pending") throw new AppError("Your instructor account is waiting for admin approval", 403);
        if (visiter.status === "rejected") throw new AppError("Your instructor application was not approved", 403);
        if (settings.maintenanceMode) {
            throw new AppError("The platform is under maintenance. Please try again later.", 503, "MAINTENANCE");
        }

        let dirty = false;
        if (!visiter.googleId && payload.sub) {
            visiter.googleId = payload.sub;
            dirty = true;
        }
        if (!visiter.avatar && payload.picture) {
            visiter.avatar = payload.picture;
            dirty = true;
        }
        if (dirty) await visiter.save();

        return {
            accessToken: generateAccessToken(visiter),
            refreshToken: generateRefreshToken(visiter),
            visiter: visiter.toJSON(),
        };
    }

    if (!settings.allowRegistrations) {
        throw new AppError("New registrations are currently closed", 403);
    }

    const wantsInstructor = role === "instructor";
    const status = wantsInstructor && !settings.autoApproveInstructors ? "pending" : "active";
    const nameParts = String(payload.name || "").trim().split(/\s+/).filter(Boolean);
    const firstname = payload.given_name || nameParts[0] || "User";
    const lastname = payload.family_name || nameParts.slice(1).join(" ") || "Account";

    visiter = await Visiter.create({
        firstname,
        lastname,
        usermail: email,
        authProvider: "google",
        googleId: payload.sub,
        avatar: payload.picture || undefined,
        role: wantsInstructor ? "instructor" : "student",
        status,
        approvedAt: wantsInstructor && status === "active" ? new Date() : undefined,
    });

    if (visiter.role === "instructor" && visiter.status === "pending") {
        logActivity("instructor_applied", `${visiter.name} applied as an instructor`, "amber", visiter._id);
        return { visiter: visiter.toJSON(), pendingApproval: true };
    }

    logActivity("signup", `${visiter.name} joined via Google`, "green", visiter._id);
    notifyUser(visiter._id, {
        type: "welcome",
        title: "Welcome to EduVerse",
        message: "Your account is ready. Browse the catalogue and start your first course.",
        link: "/courses",
    });

    return {
        accessToken: generateAccessToken(visiter),
        refreshToken: generateRefreshToken(visiter),
        visiter: visiter.toJSON(),
    };
};

module.exports = {
    registerVisiter, loginVisiter, refreshAccess, loginOrRegisterWithGoogle
}
