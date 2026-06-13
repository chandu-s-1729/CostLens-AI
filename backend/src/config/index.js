/**
 * config/index.js
 *
 * Single source of truth for all environment variables.
 * Loaded once at startup. All other modules import from here.
 * Fails fast with a clear error if required vars are missing.
 */

require("dotenv").config();

function requireEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`[Config] Missing required environment variable: ${key}`);
  }
  return value;
}

function optionalEnv(key, defaultValue) {
  return process.env[key] || defaultValue;
}

const config = {
  server: {
    port: parseInt(optionalEnv("PORT", "3001"), 10),
    nodeEnv: optionalEnv("NODE_ENV", "development"),
    isDev: optionalEnv("NODE_ENV", "development") === "development",
  },

  cors: {
    frontendUrl: optionalEnv("FRONTEND_URL", "http://localhost:5173"),
  },

  gemini: {
    // In mock mode the key is optional — only required for live AI calls
    apiKey: optionalEnv("GEMINI_API_KEY", "mock_key"),
    model: "gemini-2.5-flash",
  },

  costEngine: {
    loadedCostMultiplier: parseFloat(
      optionalEnv("LOADED_COST_MULTIPLIER", "1.4")
    ),
    annualWorkingHours: parseInt(
      optionalEnv("ANNUAL_WORKING_HOURS", "2080"),
      10
    ),
    confidenceThreshold: parseFloat(
      optionalEnv("CONFIDENCE_THRESHOLD", "0.75")
    ),
  },
};

module.exports = config;
