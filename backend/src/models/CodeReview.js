import mongoose from "mongoose";

const suggestionSchema = new mongoose.Schema(
  {
    line: { type: Number, min: 1, default: null },
    severity: { type: String, enum: ["info", "low", "medium", "high"], required: true },
    message: { type: String, required: true, maxlength: 2_000 },
  },
  { _id: false }
);

const codeReviewSchema = new mongoose.Schema(
  {
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["completed", "failed"],
      default: "completed",
    },
    score: { type: Number, min: 0, max: 100, required: true },
    summary: { type: String, required: true, maxlength: 4_000 },
    correctness: { type: String, required: true, maxlength: 4_000 },
    performance: { type: String, required: true, maxlength: 4_000 },
    readability: { type: String, required: true, maxlength: 4_000 },
    security: { type: String, required: true, maxlength: 4_000 },
    suggestions: { type: [suggestionSchema], default: [] },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
    error: { type: String, default: "" },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

codeReviewSchema.index({ submissionId: 1 }, { unique: true });
codeReviewSchema.index({ status: 1, createdAt: -1 });

const CodeReview = mongoose.model("CodeReview", codeReviewSchema);

export default CodeReview;
