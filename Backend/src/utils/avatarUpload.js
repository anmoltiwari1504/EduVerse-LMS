const { EXT_BY_TYPE, SIGNATURES, memoryUpload, persistImage, removeImage } = require("./imageStore");

// Profile photos are stored in MongoDB (see imageStore.js) and served from /uploads/avatars/<filename>.
const avatarUpload = memoryUpload("avatar", "Image must be 2 MB or smaller");

// runs after avatarUpload; rejects files whose content is not really an image, then stores the image
const verifyAvatarContent = persistImage("avatars", (req) => String(req.user._id));

const removeAvatarFile = (avatarUrl) => removeImage("avatars", avatarUrl);

module.exports = { avatarUpload, verifyAvatarContent, removeAvatarFile, SIGNATURES, EXT_BY_TYPE };