import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  createSession,
  endSession,
  getActiveSessions,
  getMyRecentSessions,
  getSessionById,
  joinSession,
} from "../controllers/sessionController.js";
import { recordProctorEvents } from "../controllers/proctorController.js";
import { getCodeReviewStatus, requestCodeReview } from "../controllers/reviewController.js";

const router = express.Router();

router.post("/", protectRoute, createSession);
router.get("/active", protectRoute, getActiveSessions);
router.get("/my-recent", protectRoute, getMyRecentSessions);

router.get("/:id", protectRoute, getSessionById);
router.post("/:id/join", protectRoute, joinSession);
router.post("/:id/end", protectRoute, endSession);
router.post("/:id/proctor-events", protectRoute, recordProctorEvents);
router.post("/:id/review", protectRoute, requestCodeReview);
router.get("/:id/review/:submissionId", protectRoute, getCodeReviewStatus);

export default router;
