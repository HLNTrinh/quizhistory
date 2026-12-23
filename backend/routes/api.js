import { Router } from "express";
import {
  getPackageDetails, getQuestionSetQuiz, listPackages, submitQuestionSetAttempt
} from "../app/Controllers/PackageController.js";
import { getGameData, submitGameScore } from "../app/Controllers/GameController.js";
import { getDashboard, getLeaderboard } from "../app/Controllers/StudyController.js";
import { getMistakes, listFlashcards, submitMistakeReview } from "../app/Controllers/ReviewController.js";
import { getStudyMaterialDetails, listStudyMaterials } from "../app/Controllers/StudyMaterialController.js";
import { optionalAuth, requireAuth } from "../app/Middleware/requireAuth.js";

const router = Router();

router.get("/dashboard", requireAuth, getDashboard);
router.get("/leaderboard", requireAuth, getLeaderboard);
router.get("/packages", optionalAuth, listPackages);
router.get("/packages/:packageId", optionalAuth, getPackageDetails);
router.get("/materials", optionalAuth, listStudyMaterials);
router.get("/materials/:idOrSlug", optionalAuth, getStudyMaterialDetails);
router.get("/review/mistakes", requireAuth, getMistakes);
router.post("/review/mistakes/submit", requireAuth, submitMistakeReview);
router.get("/review/flashcards", optionalAuth, listFlashcards);
router.get("/question-sets/:questionSetId/quiz", requireAuth, getQuestionSetQuiz);
router.post("/question-set-attempts", requireAuth, submitQuestionSetAttempt);
router.get("/game/data", requireAuth, getGameData);
router.post("/game/scores", requireAuth, submitGameScore);

export default router;