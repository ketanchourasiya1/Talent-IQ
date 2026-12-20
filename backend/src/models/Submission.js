import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    language: {
      type: String,
      required: true,
      enum: ["javascript", "python", "java"],
    },
    code: {
      type: String,
      required: true,
      maxlength: 100_000,
    },
    testOutput: {
      type: String,
      default: "",
      maxlength: 50_000,
    },
    status: {
      type: String,
      enum: ["queued", "reviewing", "completed", "failed"],
      default: "queued",
    },
  },
  { timestamps: true }
);

submissionSchema.index({ sessionId: 1, userId: 1, createdAt: -1 });
submissionSchema.index({ status: 1, createdAt: 1 });

const Submission = mongoose.model("Submission", submissionSchema);

export default Submission;
