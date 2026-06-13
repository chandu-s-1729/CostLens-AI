/**
 * errors/index.js — Re-exports all error classes for clean imports.
 */

module.exports = {
    AppError: require("./AppError"),
    ValidationError: require("./ValidationError"),
    NotFoundError: require("./NotFoundError"),
    ClassificationError: require("./ClassificationError"),
};
