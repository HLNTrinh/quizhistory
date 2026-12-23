import mongoose from "mongoose";
import Attempt from "../Models/Attempt.js";
import MistakeProgress from "../Models/MistakeProgress.js";
import Package from "../Models/Package.js";
import Question from "../Models/Question.js";
import StudyMaterial from "../Models/StudyMaterial.js";

const DEFAULT_PERIOD = "Lịch sử Việt Nam";

function resolveTimestamp(attempt) {
  const value = attempt.completedAt || attempt.createdAt;
  const date = value ? new Date(value) : new Date(0);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

export async function computeUserMistakeStats(userId) {
  const attempts = await Attempt.find({ userId, status: "completed" })
    .select("answers createdAt completedAt")
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  if (!attempts.length) {
    return {
      pending: [],
      mastered: [],
      summary: { pendingCount: 0, masteredCount: 0, totalMistakes: 0 }
    };
  }

  const questionIdSet = new Set();
  for (const attempt of attempts) {
    for (const answer of attempt.answers || []) {
      if (answer?.question && mongoose.Types.ObjectId.isValid(answer.question)) {
        questionIdSet.add(String(answer.question));
      }
    }
  }

  if (!questionIdSet.size) {
    return {
      pending: [],
      mastered: [],
      summary: { pendingCount: 0, masteredCount: 0, totalMistakes: 0 }
    };
  }

  const questionIds = [...questionIdSet];
  const [questions, progressDocs] = await Promise.all([
    Question.find({ _id: { $in: questionIds } })
      .select("content prompt options answerIndex explanation difficulty questionSetId")
      .populate("questionSetId", "name packageId")
      .lean(),
    MistakeProgress.find({ userId, questionId: { $in: questionIds } }).lean()
  ]);

  const packageIds = [
    ...new Set(
      questions
        .map((q) => q.questionSetId?.packageId)
        .filter(Boolean)
        .map((id) => String(id))
    )
  ];
  const packages = packageIds.length
    ? await Package.find({ _id: { $in: packageIds } })
      .select("name categoryId")
      .populate("categoryId", "name")
      .lean()
    : [];

  const questionById = new Map(questions.map((q) => [String(q._id), q]));
  const packageById = new Map(packages.map((p) => [String(p._id), p]));
  const progressByQuestionId = new Map(progressDocs.map((p) => [String(p.questionId), p]));

  const tracker = new Map();

  for (const attempt of attempts) {
    const attemptDate = resolveTimestamp(attempt);
    for (const answer of attempt.answers || []) {
      const qId = answer?.question ? String(answer.question) : "";
      const question = questionById.get(qId);
      if (!question) continue;

      const current = tracker.get(qId) || {
        wrongCount: 0,
        lastWrongAt: null,
        lastSelectedIndex: null,
        lastCorrectAt: null
      };

      if (answer.selectedIndex === question.answerIndex) {
        if (!current.lastCorrectAt || attemptDate > current.lastCorrectAt) {
          current.lastCorrectAt = attemptDate;
        }
      } else {
        current.wrongCount += 1;
        if (!current.lastWrongAt || attemptDate >= current.lastWrongAt) {
          current.lastWrongAt = attemptDate;
          current.lastSelectedIndex = answer.selectedIndex >= 0 ? answer.selectedIndex : null;
        }
      }
      tracker.set(qId, current);
    }
  }

  const pending = [];
  const mastered = [];

  for (const [qId, record] of tracker.entries()) {
    if (record.wrongCount === 0) continue;

    const question = questionById.get(qId);
    if (!question) continue;

    const progress = progressByQuestionId.get(qId);
    let lastCorrectAt = record.lastCorrectAt;
    if (progress?.resolvedAt) {
      const resolvedDate = new Date(progress.resolvedAt);
      if (!Number.isNaN(resolvedDate.getTime()) && (!lastCorrectAt || resolvedDate > lastCorrectAt)) {
        lastCorrectAt = resolvedDate;
      }
    }

    const questionSet = question.questionSetId && typeof question.questionSetId === "object"
      ? question.questionSetId
      : null;
    const pkg = questionSet?.packageId ? packageById.get(String(questionSet.packageId)) : null;

    const baseInfo = {
      _id: question._id,
      prompt: question.prompt || question.content,
      options: question.options,
      wrongCount: record.wrongCount,
      difficulty: question.difficulty || "medium",
      questionSetName: questionSet?.name || "Bộ câu hỏi lịch sử",
      packageId: pkg?._id || questionSet?.packageId || null,
      packageName: pkg?.name || "Chuyên đề lịch sử",
      period: pkg?.categoryId?.name || DEFAULT_PERIOD
    };

    if (!lastCorrectAt || record.lastWrongAt > lastCorrectAt) {
      pending.push({
        ...baseInfo,
        lastSelectedIndex: record.lastSelectedIndex,
        lastWrongAt: record.lastWrongAt
      });
    } else {
      mastered.push({
        ...baseInfo,
        answerIndex: question.answerIndex,
        explanation: question.explanation || "",
        resolvedAt: lastCorrectAt
      });
    }
  }

  pending.sort((a, b) => new Date(b.lastWrongAt) - new Date(a.lastWrongAt));
  mastered.sort((a, b) => new Date(b.resolvedAt) - new Date(a.resolvedAt));

  return {
    pending,
    mastered,
    summary: {
      pendingCount: pending.length,
      masteredCount: mastered.length,
      totalMistakes: pending.length + mastered.length
    }
  };
}

export async function getMistakes(request, response) {
  const result = await computeUserMistakeStats(request.user.sub);
  response.json(result);
}

export async function submitMistakeReview(request, response) {
  const { answers } = request.body || {};
  if (!Array.isArray(answers) || !answers.length) {
    return response.status(400).json({ message: "Hãy chọn đáp án cho các câu hỏi cần ôn lại." });
  }

  const submittedMap = new Map();
  for (const item of answers) {
    if (!item || !mongoose.Types.ObjectId.isValid(item.questionId)) {
      return response.status(400).json({ message: "Danh sách câu hỏi gửi lên chưa hợp lệ." });
    }
    if (!Number.isInteger(item.selectedIndex) || item.selectedIndex < 0 || item.selectedIndex > 3) {
      return response.status(400).json({ message: "Đáp án đã chọn không hợp lệ." });
    }
    submittedMap.set(String(item.questionId), item.selectedIndex);
  }

  const questions = await Question.find({ _id: { $in: [...submittedMap.keys()] } })
    .select("content prompt options answerIndex explanation")
    .lean();

  if (!questions.length) {
    return response.status(400).json({ message: "Không tìm thấy câu hỏi phù hợp để chấm điểm." });
  }

  const questionById = new Map(questions.map((q) => [String(q._id), q]));
  const now = new Date();
  let score = 0;
  let newlyMastered = 0;
  const review = [];

  for (const [qId, selectedIndex] of submittedMap.entries()) {
    const question = questionById.get(qId);
    if (!question) continue;

    const isCorrect = selectedIndex === question.answerIndex;
    if (isCorrect) {
      score += 1;
      newlyMastered += 1;
      await MistakeProgress.findOneAndUpdate(
        { userId: request.user.sub, questionId: question._id },
        {
          $set: { resolvedAt: now },
          $inc: { reviewCount: 1 }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } else {
      await MistakeProgress.deleteOne({ userId: request.user.sub, questionId: question._id });
    }

    review.push({
      questionId: question._id,
      prompt: question.prompt || question.content,
      options: question.options,
      selectedIndex,
      answerIndex: question.answerIndex,
      isCorrect,
      explanation: question.explanation || ""
    });
  }

  response.json({
    score,
    totalQuestions: review.length,
    newlyMastered,
    review
  });
}

export async function listFlashcards(request, response) {
  const filter = { status: "active" };
  if (typeof request.query.period === "string" && request.query.period.trim()) {
    filter.period = request.query.period.trim();
  }
  if (typeof request.query.materialSlug === "string" && request.query.materialSlug.trim()) {
    filter.slug = request.query.materialSlug.trim().toLowerCase();
  }

  const materials = await StudyMaterial.find(filter)
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const typeFilter = typeof request.query.type === "string" ? request.query.type.trim().toLowerCase() : "";
  const cards = [];
  const periodSet = new Set();

  for (const material of materials) {
    if (material.period) periodSet.add(material.period);

    if (!typeFilter || typeFilter === "timeline") {
      for (const [index, milestone] of (material.timeline || []).entries()) {
        cards.push({
          id: `${material.slug}-timeline-${index}`,
          type: "timeline",
          typeLabel: "Mốc thời gian",
          period: material.period,
          materialTitle: material.title,
          materialSlug: material.slug,
          packageId: material.packageId || null,
          frontBadge: material.period,
          front: milestone.year,
          frontHint: "Sự kiện lịch sử nào gắn với mốc thời gian này?",
          backTitle: milestone.title,
          backDetail: milestone.detail || ""
        });
      }
    }

    if (!typeFilter || typeFilter === "figure") {
      for (const [index, figure] of (material.keyFigures || []).entries()) {
        cards.push({
          id: `${material.slug}-figure-${index}`,
          type: "figure",
          typeLabel: "Nhân vật lịch sử",
          period: material.period,
          materialTitle: material.title,
          materialSlug: material.slug,
          packageId: material.packageId || null,
          frontBadge: material.period,
          front: figure.name,
          frontHint: "Vai trò và đóng góp tiêu biểu trong lịch sử là gì?",
          backTitle: figure.role || material.title,
          backDetail: figure.contribution || ""
        });
      }
    }
  }

  response.json({
    total: cards.length,
    periods: [...periodSet],
    cards
  });
}
