import { Inngest } from "inngest";
import { connectDB } from "./db.js";
import User from "../models/User.js";
import Submission from "../models/Submission.js";
import CodeReview from "../models/CodeReview.js";
import { ENV } from "./env.js";
import { deleteStreamUser, upsertStreamUser } from "./stream.js";

export const inngest = new Inngest({ id: "talent-iq" });

const syncUser = inngest.createFunction(
  { id: "sync-user" },
  { event: "clerk/user.created" },
  async ({ event }) => {
    await connectDB();

    const { id, email_addresses, first_name, last_name, image_url } = event.data;

    const newUser = {
      clerkId: id,
      email: email_addresses[0]?.email_address,
      name: `${first_name || ""} ${last_name || ""}`,
      profileImage: image_url,
    };

    await User.create(newUser);

    await upsertStreamUser({
      id: newUser.clerkId.toString(),
      name: newUser.name,
      image: newUser.profileImage,
    });
  }
);

const deleteUserFromDB = inngest.createFunction(
  { id: "delete-user-from-db" },
  { event: "clerk/user.deleted" },
  async ({ event }) => {
    await connectDB();

    const { id } = event.data;
    await User.deleteOne({ clerkId: id });

    await deleteStreamUser(id.toString());
  }
);

const REVIEW_PROMPT_VERSION = "v1";
const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "summary", "correctness", "performance", "readability", "security", "suggestions"],
  properties: {
    score: { type: "number", minimum: 0, maximum: 100 },
    summary: { type: "string" },
    correctness: { type: "string" },
    performance: { type: "string" },
    readability: { type: "string" },
    security: { type: "string" },
    suggestions: {
      type: "array",
      maxItems: 20,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["line", "severity", "message"],
        properties: {
          line: {
            anyOf: [{ type: "integer", minimum: 1 }, { type: "null" }],
          },
          severity: { type: "string", enum: ["info", "low", "medium", "high"] },
          message: { type: "string" },
        },
      },
    },
  },
};

const assertReviewShape = (review) => {
  const requiredTextFields = [
    "summary",
    "correctness",
    "performance",
    "readability",
    "security",
  ];

  if (
    !review ||
    !Number.isFinite(review.score) ||
    review.score < 0 ||
    review.score > 100 ||
    requiredTextFields.some((field) => typeof review[field] !== "string") ||
    !Array.isArray(review.suggestions)
  ) {
    throw new Error("AI response did not match the code review schema");
  }

  return {
    score: Math.round(review.score),
    summary: review.summary,
    correctness: review.correctness,
    performance: review.performance,
    readability: review.readability,
    security: review.security,
    suggestions: review.suggestions.slice(0, 20).map((suggestion) => ({
      line: Number.isInteger(suggestion.line) ? suggestion.line : null,
      severity: ["info", "low", "medium", "high"].includes(suggestion.severity)
        ? suggestion.severity
        : "info",
      message: String(suggestion.message || "Review this section."),
    })),
  };
};

const requestAiReview = async (submission) => {
  if (!ENV.AI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.AI_REVIEW_TIMEOUT_MS);

  try {
    const response = await fetch(ENV.AI_API_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${ENV.AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: ENV.AI_MODEL,
        temperature: 0.2,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "talent_iq_code_review",
            strict: true,
            schema: REVIEW_SCHEMA,
          },
        },
        messages: [
          {
            role: "system",
            content:
              "You are a precise senior code reviewer. Review only the submitted code. Be constructive, concise, and return JSON matching the provided schema.",
          },
          {
            role: "user",
            content: [
              `Language: ${submission.language}`,
              "Review the following candidate solution:",
              "```",
              submission.code,
              "```",
              `Observed test output:\n${submission.testOutput || "No test output provided."}`,
            ].join("\n"),
          },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`AI provider returned ${response.status}: ${detail.slice(0, 300)}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("AI provider returned no review content");

    return assertReviewShape(JSON.parse(content));
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`AI review timed out after ${ENV.AI_REVIEW_TIMEOUT_MS}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

const codeReviewRequested = inngest.createFunction(
  {
    id: "code-review-requested",
    name: "AI code review",
    retries: 3,
    onFailure: async ({ event, error }) => {
      await connectDB();
      const submissionId = event.data.event.data.submissionId;
      await Submission.findByIdAndUpdate(submissionId, { status: "failed" });
      console.error(`AI review failed after retries for ${submissionId}:`, error.message);
    },
  },
  { event: "code.review.requested" },
  async ({ event, step }) => {
    await connectDB();
    const { submissionId } = event.data;

    const submission = await step.run("load-submission", async () => {
      return Submission.findById(submissionId).lean();
    });

    if (!submission) throw new Error(`Submission not found: ${submissionId}`);

    const existingReview = await step.run("check-existing-review", async () => {
      return CodeReview.findOne({ submissionId: submission._id, status: "completed" }).lean();
    });

    if (existingReview) return { submissionId, status: "completed", reviewId: existingReview._id };

    await step.run("mark-reviewing", async () => {
      await Submission.findByIdAndUpdate(submission._id, { status: "reviewing" });
    });

    const review = await step.run("generate-review", () => requestAiReview(submission));

    const savedReview = await step.run("save-review", async () => {
      const saved = await CodeReview.findOneAndUpdate(
        { submissionId: submission._id },
        {
          $set: {
            ...review,
            status: "completed",
            provider: "openai-compatible",
            model: ENV.AI_MODEL,
            promptVersion: REVIEW_PROMPT_VERSION,
            completedAt: new Date(),
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );

      await Submission.findByIdAndUpdate(submission._id, { status: "completed" });
      return saved;
    });

    return { submissionId, status: "completed", reviewId: savedReview._id };
  }
);

export const functions = [syncUser, deleteUserFromDB, codeReviewRequested];
