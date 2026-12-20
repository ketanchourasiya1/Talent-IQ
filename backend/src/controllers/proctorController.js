import mongoose from "mongoose";
import Session from "../models/Session.js";
import ProctorEvent from "../models/ProctorEvent.js";

const EVENT_TYPES = new Set(["tab_hidden", "window_blur", "copy", "paste"]);

export async function recordProctorEvents(req, res) {
  try {
    const { id } = req.params;
    const { events } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid session id" });
    }

    if (!Array.isArray(events) || events.length === 0 || events.length > 50) {
      return res.status(400).json({ message: "Events must be a non-empty array of up to 50 items" });
    }

    const session = await Session.findById(id).select("host participant status");
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.status !== "active") {
      return res.status(409).json({ message: "Proctoring is only available for active sessions" });
    }

    const userId = req.user._id.toString();
    const isMember = [session.host, session.participant]
      .filter(Boolean)
      .some((memberId) => memberId.toString() === userId);

    if (!isMember) return res.status(403).json({ message: "You are not a member of this session" });

    const documents = events.map((event) => {
      const occurredAt = new Date(event?.occurredAt);
      const hasValidDate = !Number.isNaN(occurredAt.getTime());
      const durationMs = Number.isFinite(event?.durationMs)
        ? Math.max(0, Math.min(86_400_000, Math.round(event.durationMs)))
        : null;

      return {
        sessionId: session._id,
        userId: req.user._id,
        type: EVENT_TYPES.has(event?.type) ? event.type : null,
        occurredAt: hasValidDate ? occurredAt : new Date(),
        durationMs,
      };
    });

    if (documents.some((event) => !event.type)) {
      return res.status(400).json({ message: "Unsupported proctor event type" });
    }

    await ProctorEvent.insertMany(documents, { ordered: true });
    return res.status(202).json({ accepted: documents.length });
  } catch (error) {
    console.error("Error recording proctor events:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
