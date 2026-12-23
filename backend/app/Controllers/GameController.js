import mongoose from "mongoose";
import GameScore from "../Models/GameScore.js";
import Package from "../Models/Package.js";
import Question from "../Models/Question.js";
import QuestionSet from "../Models/QuestionSet.js";
import StudyMaterial from "../Models/StudyMaterial.js";

const VALID_MODES = ["blitz", "match", "timeline"];
const DEFAULT_PERIOD = "Lịch sử Việt Nam";

const PLAYER_RANKS = [
  { level: 1, minScore: 0, title: "Mầm Non Sử Việt", stickerId: "lac-bird" },
  { level: 2, minScore: 600, title: "Đồng Ấu Đọc Sử", stickerId: "lotus-bun" },
  { level: 3, minScore: 1500, title: "Tú Tài Tập Sự", stickerId: "drum-buddy" },
  { level: 4, minScore: 3000, title: "Cử Nhân Tinh Thông", stickerId: "scroll-cat" },
  { level: 5, minScore: 5000, title: "Tiến Sĩ Lịch Sử", stickerId: "hat-scholar" },
  { level: 6, minScore: 8000, title: "Thám Hoa Bác Học", stickerId: "lantern-glow" },
  { level: 7, minScore: 12000, title: "Bảng Nhãn Kiệt Xuất", stickerId: "dragon-baby" },
  { level: 8, minScore: 18000, title: "Trạng Nguyên Sử Ký", stickerId: "trang-nguyen" }
];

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

function computePlayerRank(totalScore) {
  let current = PLAYER_RANKS[0];
  let next = PLAYER_RANKS[1] || null;
  for (let i = 0; i < PLAYER_RANKS.length; i += 1) {
    if (totalScore >= PLAYER_RANKS[i].minScore) {
      current = PLAYER_RANKS[i];
      next = PLAYER_RANKS[i + 1] || null;
    }
  }
  const isMax = !next;
  const currentFloor = current.minScore;
  const nextThreshold = next ? next.minScore : current.minScore;
  const progressPercent = isMax
    ? 100
    : Math.max(0, Math.min(100, Math.round(((totalScore - currentFloor) / (nextThreshold - currentFloor)) * 100)));

  return {
    level: current.level,
    title: current.title,
    stickerId: current.stickerId,
    totalScore,
    currentFloor,
    nextThreshold,
    progressPercent,
    isMax
  };
}

async function computeUserProgression(userId) {
  const docs = await GameScore.find({ userId })
    .select("mode level score maxCombo correctCount totalCount")
    .lean();

  let totalScore = 0;
  let maxSingleScore = 0;
  let maxComboAny = 0;
  let hasLevel3Clear = false;
  let hasTimelineStar = false;
  const playedModes = new Set();
  const modeBest = { blitz: 0, match: 0, timeline: 0 };
  const levelBests = {
    blitz: { 1: 0, 2: 0, 3: 0 },
    match: { 1: 0, 2: 0, 3: 0 },
    timeline: { 1: 0, 2: 0, 3: 0 }
  };
  const modeHasLv2Trigger = { blitz: false, match: false, timeline: false };
  const modeHasLv3Trigger = { blitz: false, match: false, timeline: false };

  for (const doc of docs) {
    const mode = doc.mode;
    if (!VALID_MODES.includes(mode)) continue;

    const lvl = [1, 2, 3].includes(Number(doc.level)) ? Number(doc.level) : 1;
    const score = Number(doc.score) || 0;
    const maxCombo = Number(doc.maxCombo) || 0;
    const correctCount = Number(doc.correctCount) || 0;
    const totalCount = Number(doc.totalCount) || 0;

    playedModes.add(mode);
    totalScore += score;
    if (score > maxSingleScore) maxSingleScore = score;
    if (maxCombo > maxComboAny) maxComboAny = maxCombo;
    if (score > modeBest[mode]) modeBest[mode] = score;
    if (score > levelBests[mode][lvl]) levelBests[mode][lvl] = score;

    if (lvl >= 2 || (totalCount > 0 && correctCount / totalCount >= 0.5 && score >= 300)) {
      modeHasLv2Trigger[mode] = true;
    }
    if (lvl === 3) {
      modeHasLv3Trigger[mode] = true;
      if (score >= 600) hasLevel3Clear = true;
    }
    if (mode === "timeline" && ((totalCount > 0 && correctCount >= Math.min(4, totalCount)) || score >= 900)) {
      hasTimelineStar = true;
    }
  }

  const unlockedLevels = { blitz: 1, match: 1, timeline: 1 };
  for (const mode of VALID_MODES) {
    if (levelBests[mode][1] >= 400 || modeHasLv2Trigger[mode]) {
      unlockedLevels[mode] = 2;
    }
    if (
      unlockedLevels[mode] >= 2 &&
      (levelBests[mode][2] >= 900 || modeHasLv3Trigger[mode] || levelBests[mode][1] >= 1800)
    ) {
      unlockedLevels[mode] = 3;
    }
  }

  const unlockedStickers = ["lac-bird"];
  if (docs.length >= 1) unlockedStickers.push("lotus-bun");
  if (playedModes.has("blitz")) unlockedStickers.push("hourglass-star");
  if (modeBest.match >= 600) unlockedStickers.push("scroll-cat");
  if (maxComboAny >= 3) unlockedStickers.push("bamboo-panda");
  if (unlockedLevels.blitz >= 2 || unlockedLevels.match >= 2 || unlockedLevels.timeline >= 2) {
    unlockedStickers.push("drum-buddy");
  }
  if (hasTimelineStar) unlockedStickers.push("hat-scholar");
  if (playedModes.has("blitz") && playedModes.has("match") && playedModes.has("timeline")) {
    unlockedStickers.push("lantern-glow");
  }
  if (maxSingleScore >= 1000) unlockedStickers.push("star-trophy");
  if (unlockedLevels.blitz >= 3 || unlockedLevels.match >= 3 || unlockedLevels.timeline >= 3) {
    unlockedStickers.push("dragon-baby");
  }
  if (hasLevel3Clear) unlockedStickers.push("turtle-sage");
  if (totalScore >= 5000) unlockedStickers.push("trang-nguyen");

  return {
    playerLevel: computePlayerRank(totalScore),
    totalScore,
    gamesPlayed: docs.length,
    levelBests,
    unlockedLevels,
    unlockedStickers
  };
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
        level: { $first: { $ifNull: ["$level", 1] } },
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
        maxCombo: 1,
        level: 1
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

  const [packages, questionSets, materials, personalBest, progression, blitzTop, matchTop, timelineTop] = await Promise.all([
    Package.find({ status: "active" }).populate("categoryId", "name").lean(),
    QuestionSet.find({ status: "active" }).select("_id packageId").lean(),
    StudyMaterial.find({ status: "active" }).sort({ order: 1, createdAt: 1 }).lean(),
    getPersonalBestMap(userId),
    computeUserProgression(userId),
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
      .select("content prompt options answerIndex explanation difficulty questionSetId")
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
        difficulty: q.difficulty || "medium",
        period: activeSetPeriodById.get(String(q.questionSetId)) || DEFAULT_PERIOD
      }))
  ).slice(0, 80);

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
    progression,
    topScores: {
      blitz: blitzTop,
      match: matchTop,
      timeline: timelineTop
    }
  });
}

export async function submitGameScore(request, response) {
  const { mode, level = 1, score, maxCombo = 0, correctCount = 0, totalCount = 0, timeSpent = 0 } = request.body || {};

  if (!VALID_MODES.includes(mode)) {
    return response.status(400).json({ message: "Chế độ trò chơi không hợp lệ." });
  }
  const numericLevel = Number(level);
  if (!Number.isInteger(numericLevel) || numericLevel < 1 || numericLevel > 3) {
    return response.status(400).json({ message: "Cấp độ trò chơi không hợp lệ (1 - 3)." });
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
  const [previousBestDoc, beforeProgression] = await Promise.all([
    GameScore.findOne({ userId, mode }).sort({ score: -1 }).select("score").lean(),
    computeUserProgression(userId)
  ]);
  const previousBest = previousBestDoc?.score || 0;
  const finalScore = Math.round(numericScore);

  const saved = await GameScore.create({
    userId,
    mode,
    level: numericLevel,
    score: finalScore,
    maxCombo: Math.round(numericCombo),
    correctCount: Math.round(numericCorrect),
    totalCount: Math.round(numericTotal),
    timeSpent: Math.round(numericTime)
  });

  const [personalBest, modeTop, afterProgression] = await Promise.all([
    getPersonalBestMap(userId),
    getTopScoresByMode(mode, 5),
    computeUserProgression(userId)
  ]);

  const beforeSet = new Set(beforeProgression.unlockedStickers);
  const newlyUnlockedStickers = afterProgression.unlockedStickers.filter((id) => !beforeSet.has(id));
  const newlyUnlockedLevel = afterProgression.unlockedLevels[mode] > beforeProgression.unlockedLevels[mode]
    ? afterProgression.unlockedLevels[mode]
    : null;
  const leveledUpRank = afterProgression.playerLevel.level > beforeProgression.playerLevel.level;

  response.status(201).json({
    score: saved,
    isNewRecord: finalScore > 0 && finalScore > previousBest,
    personalBest,
    modeTop,
    progression: afterProgression,
    newlyUnlockedStickers,
    newlyUnlockedLevel,
    leveledUpRank
  });
}
