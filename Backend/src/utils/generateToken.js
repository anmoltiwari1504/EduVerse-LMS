const jwt = require('jsonwebtoken');

exports.generateAccessToken = (user) => {
    return jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: "15m" }
    );
};

// expiresIn defaults to 7 days; admin sessions pass a shorter value
exports.generateRefreshToken = (user, expiresIn = "7d") => {
    return jwt.sign(
        { id: user._id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn }
    );
};
