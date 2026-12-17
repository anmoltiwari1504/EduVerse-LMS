const jwt = require('jsonwebtoken');

exports.generateAccessToken = (user, extra = {}) => {
    return jwt.sign(
        { id: user._id, role: user.role, ...extra },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: "15m" }
    );
};

// expiresIn defaults to 7 days; admin sessions pass a shorter value
exports.generateRefreshToken = (user, expiresIn = "7d", extra = {}) => {
    return jwt.sign(
        { id: user._id, ...extra },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn }
    );
};
