import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const ENV = {
  PORT: Number(process.env.PORT) || 3000,
  DB_URL: process.env.DB_URL,
  NODE_ENV: process.env.NODE_ENV || "development",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
  CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
  INNGEST_EVENT_KEY: process.env.INNGEST_EVENT_KEY,
  INNGEST_SIGNING_KEY: process.env.INNGEST_SIGNING_KEY,
  STREAM_API_KEY: process.env.STREAM_API_KEY,
  STREAM_API_SECRET: process.env.STREAM_API_SECRET,
  AI_API_KEY: process.env.OPENAI_API_KEY,
  AI_API_URL: process.env.OPENAI_API_URL || "https://api.openai.com/v1/chat/completions",
  AI_MODEL: process.env.OPENAI_MODEL || "gpt-4o-mini",
  AI_REVIEW_TIMEOUT_MS: Math.max(1_000, Number(process.env.AI_REVIEW_TIMEOUT_MS) || 20_000),
};

export const validateEnv = () => {
  const required = ["DB_URL", "CLERK_SECRET_KEY", "STREAM_API_KEY", "STREAM_API_SECRET"];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
};
