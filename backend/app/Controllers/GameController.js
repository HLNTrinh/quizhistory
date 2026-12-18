import mongoose from "mongoose";
import GameScore from "../Models/GameScore.js";
import Package from "../Models/Package.js";
import Question from "../Models/Question.js";
import QuestionSet from "../Models/QuestionSet.js";
import StudyMaterial from "../Models/StudyMaterial.js";

const VALID_MODES = ["blitz", "match", "timeline"];
const DEFAULT_PERIOD = "Lịch sử Việt Nam";

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseHistoricalYear(yearLabel = "") {
  const text = String(yearLabel || "").trim();
  const match = text.match(/\d{1,4}/);
  if (!match) return null;
  const num = Number.parseInt(match[0], 10);
  if (!Number.isFinite(num)) return null;
  return /tcn/i.test(text) ? -num : num;
}

async function getTopScoresByMode(mode, limit = 5) {
  const rows = await GameScore.aggregate([
    { $match: { mode } },
    { $sort: { score: -1, maxCombo: -1, createdAt: 1 } },
    {
      $group: {
        _id: "$userId",
        score: { $first: "$score" },
        maxCombo: { $first: "$maxCombo" },
        createdAt: { $first: "$createdAt" }
      }
    },
    { $sort: { score: -1, maxCombo: -1, createdAt: 1 } },
    { $limit: limit },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user"
      }
    },
    { $unwind: "$user" },
    { $match: { "user.role": "student" } },
    {
      $project: {
        _id: 0,
        userId: "$user._id",
        name: { $ifNull: ["$user.name", "$user.fullName"] },
        avatar: { $ifNull: ["$user.avatar", ""] },
        score: 1,
        maxCombo: 1
      }
    }
  ]);
  return rows;
}

async function getPersonalBestMap(userId) {
  const rows = await GameScore.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: "$mode", bestScore: { $max: "$score" } } }
  ]);
  const map = { blitz: 0, match: 0, timeline: 0 };
  for (const row of rows) {
    if (VALID_MODES.includes(row._id)) {
      map[row._id] = Number(row.bestScore) || 0;
    }
  }
  return map;
}

export async function getGameData(request, response) {
  const userId = request.user.sub;

  const [packages, questionSets, materials, personalBest, blitzTop, matchTop, timelineTop] = await Promise.all([
    Package.find({ status: "active" }).populate("categoryId", "name").lean(),
    QuestionSet.find({ status: "active" }).select("_id packageId").lean(),
    StudyMaterial.find({ status: "active" }).sort({ order: 1, createdAt: 1 }).lean(),
    getPersonalBestMap(userId),
    getTopScoresByMode("blitz", 5),
    getTopScoresByMode("match", 5),
    getTopScoresByMode("timeline", 5)
  ]);

  const packagePeriodById = new Map(
    packages.map((pkg) => [String(pkg._id), pkg.categoryId?.name || DEFAULT_PERIOD])
  );
  const activeSetPeriodById = new Map();
  for (const qSet of questionSets) {
    const pkgId = String(qSet.packageId);
    if (packagePeriodById.has(pkgId)) {
      activeSetPeriodById.set(String(qSet._id), packagePeriodById.get(pkgId));
    }
  }

  const questions = activeSetPeriodById.size
    ? await Question.find({ questionSetId: { $in: [...activeSetPeriodById.keys()] } })
      .select("content prompt options answerIndex explanation questionSetId")
      .lean()
    : [];

  const blitzQuestions = shuffle(
    questions
      .filter((q) => (q.prompt || q.content) && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex))
      .map((q) => ({
        id: String(q._id),
        prompt: q.prompt || q.content,
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: q.explanation || "",
        period: activeSetPeriodById.get(String(q.questionSetId)) || DEFAULT_PERIOD
      }))
  ).slice(0, 60);

  const matchPairs = [];
  const seenMatchKeys = new Set();
  const timelineEvents = [];
  const seenYears = new Set();

  for (const material of materials) {
    const period = material.period || DEFAULT_PERIOD;

    for (const [idx, milestone] of (material.timeline || []).entries()) {
      const yearLabel = String(milestone.year || "").trim();
      const title = String(milestone.title || "").trim();
      const detail = String(milestone.detail || "").trim();

      if (yearLabel && title) {
        const pairKey = `${yearLabel.toLowerCase()}::${title.toLowerCase()}`;
        if (!seenMatchKeys.has(pairKey)) {
          seenMatchKeys.add(pairKey);
          matchPairs.push({
            id: `${material.slug}-tl-${idx}`,
            left: yearLabel,
            right: title,
            leftLabel: "Mốc năm",
            rightLabel: "Sự kiện",
            period,
            detail
          });
        }

        const sortYear = parseHistoricalYear(yearLabel);
        if (sortYear !== null && !seenYears.has(sortYear)) {
          seenYears.add(sortYear);
          timelineEvents.push({
            id: `${material.slug}-ev-${idx}`,
            yearLabel,
            sortYear,
            title,
            period,
            detail
          });
        }
      }
    }

    for (const [idx, figure] of (material.keyFigures || []).entries()) {
      const name = String(figure.name || "").trim();
      const role = String(figure.role || "").trim();
      const detail = String(figure.contribution || "").trim();

      if (name && role) {
        const pairKey = `${name.toLowerCase()}::${role.toLowerCase()}`;
        if (!seenMatchKeys.has(pairKey)) {
          seenMatchKeys.add(pairKey);
          matchPairs.push({
            id: `${material.slug}-fg-${idx}`,
            left: name,
            right: role,
            leftLabel: "Nhân vật",
            rightLabel: "Vai trò",
            period,
            detail
          });
        }
      }
    }
  }

  response.json({
    blitzQuestions,
    matchPairs,
    timelineEvents,
    personalBest,
    topScores: {
      blitz: blitzTop,
      match: matchTop,
      timeline: timelineTop
    }
  });
}

export async function submitGameScore(request, response) {
  const { mode, score, maxCombo = 0, correctCount = 0, totalCount = 0, timeSpent = 0 } = request.body || {};

  if (!VALID_MODES.includes(mode)) {
    return response.status(400).json({ message: "Chế độ trò chơi không hợp lệ." });
  }
  const numericScore = Number(score);
  const numericCombo = Number(maxCombo);
  const numericCorrect = Number(correctCount);
  const numericTotal = Number(totalCount);
  const numericTime = Number(timeSpent);

  if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100000) {
    return response.status(400).json({ message: "Điểm số không hợp lệ." });
  }
  if (!Number.isFinite(numericCombo) || numericCombo < 0 || numericCombo > 500) {
    return response.status(400).json({ message: "Chuỗi combo không hợp lệ." });
  }
  if (!Number.isFinite(numericCorrect) || numericCorrect < 0 || numericCorrect > 500) {
    return response.status(400).json({ message: "Số câu đúng không hợp lệ." });
  }
  if (!Number.isFinite(numericTotal) || numericTotal < 0 || numericTotal > 500) {
    return response.status(400).json({ message: "Tổng số lượt không hợp lệ." });
  }
  if (!Number.isFinite(numericTime) || numericTime < 0 || numericTime > 7200) {
    return response.status(400).json({ message: "Thời gian chơi không hợp lệ." });
  }

  const userId = request.user.sub;
  const previousBestDoc = await GameScore.findOne({ userId, mode }).sort({ score: -1 }).select("score").lean();
  const previousBest = previousBestDoc?.score || 0;
  const finalScore = Math.round(numericScore);

  const saved = await GameScore.create({
    userId,
    mode,
    score: finalScore,
    maxCombo: Math.round(numericCombo),
    correctCount: Math.round(numericCorrect),
    totalCount: Math.round(numericTotal),
    timeSpent: Math.round(numericTime)
  });

  const [personalBest, modeTop] = await Promise.all([
    getPersonalBestMap(userId),
    getTopScoresByMode(mode, 5)
  ]);

  response.status(201).json({
    score: saved,
    isNewRecord: finalScore > 0 && finalScore > previousBest,
    personalBest,
    modeTop
  });
}
