import mongoose from "mongoose";
import Session from "../models/Session.js";
import Submission from "../models/Submission.js";
import CodeReview from "../models/CodeReview.js";
import { inngest } from "../lib/inngest.js";

const SUPPORTED_LANGUAGES = new Set(["javascript", "python", "java"]);

export async function requestCodeReview(req, res) {
  try {
    const { id } = req.params;
    const { language, code, testOutput = "" } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid session id" });
    }

    if (!SUPPORTED_LANGUAGES.has(language)) {
      return res.status(400).json({ message: "Unsupported language" });
    }

    if (typeof code !== "string" || code.trim().length === 0 || code.length > 100_000) {
      return res.status(400).json({ message: "Code must be a non-empty string under 100KB" });
    }

    if (typeof testOutput !== "string" || testOutput.length > 50_000) {
      return res.status(400).json({ message: "Test output must be under 50KB" });
    }

    const session = await Session.findById(id).select("host participant");
    if (!session) return res.status(404).json({ message: "Session not found" });

    const userId = req.user._id.toString();
    const isMember = [session.host, session.participant]
      .filter(Boolean)
      .some((memberId) => memberId.toString() === userId);

    if (!isMember) return res.status(403).json({ message: "You are not a member of this session" });

    const submission = await Submission.create({
      sessionId: session._id,
      userId: req.user._id,
      language,
      code,
      testOutput,
    });

    try {
      await inngest.send({
        name: "code.review.requested",
        data: { submissionId: submission._id.toString() },
      });
    } catch (error) {
      await Submission.findByIdAndUpdate(submission._id, { status: "failed" });
      throw error;
    }

    return res.status(202).json({
      submissionId: submission._id,
      status: submission.status,
      message: "Code review queued",
    });
  } catch (error) {
    console.error("Error requesting code review:", error.message);
    return res.status(500).json({ message: "Unable to queue code review" });
  }
}

export async function getCodeReviewStatus(req, res) {
  try {
    const { id, submissionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(submissionId)) {
      return res.status(400).json({ message: "Invalid review identifiers" });
    }

    const session = await Session.findById(id).select("host participant");
    if (!session) return res.status(404).json({ message: "Session not found" });

    const userId = req.user._id.toString();
    const isMember = [session.host, session.participant]
      .filter(Boolean)
      .some((memberId) => memberId.toString() === userId);

    if (!isMember) return res.status(403).json({ message: "You are not a member of this session" });

    const submission = await Submission.findOne({ _id: submissionId, sessionId: id })
      .select("status")
      .lean();
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    const review =
      submission.status === "completed"
        ? await CodeReview.findOne({ submissionId }).lean()
        : null;

    return res.status(200).json({
      submissionId,
      status: submission.status,
      review,
    });
  } catch (error) {
    console.error("Error fetching code review status:", error.message);
    return res.status(500).json({ message: "Unable to fetch code review" });
  }
}
