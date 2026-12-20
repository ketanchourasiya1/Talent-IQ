import mongoose from "mongoose";

const proctorEventSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["tab_hidden", "window_blur", "copy", "paste"],
      required: true,
    },
    occurredAt: {
      type: Date,
      required: true,
    },
    durationMs: {
      type: Number,
      min: 0,
      max: 86_400_000,
      default: null,
    },
  },
  { timestamps: true }
);

proctorEventSchema.index({ sessionId: 1, userId: 1, occurredAt: 1 });
proctorEventSchema.index({ sessionId: 1, type: 1, occurredAt: -1 });

const ProctorEvent = mongoose.model("ProctorEvent", proctorEventSchema);

export default ProctorEvent;
