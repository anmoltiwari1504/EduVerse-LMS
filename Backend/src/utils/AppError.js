// Error with an HTTP status code. The error middleware turns it into a JSON response.
class AppError extends Error {
  constructor(message, status = 400, code) {
    super(message);
    this.status = status;
    if (code) this.code = code;
  }
}

module.exports = AppError;
