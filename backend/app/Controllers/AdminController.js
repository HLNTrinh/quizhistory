import mongoose from "mongoose";
import Attempt from "../Models/Attempt.js";
import Package from "../Models/Package.js";
import Progress from "../Models/Progress.js";
import Question from "../Models/Question.js";
import QuestionSet from "../Models/QuestionSet.js";
import Ranking from "../Models/Ranking.js";
import StudyMaterial from "../Models/StudyMaterial.js";
import User from "../Models/User.js";
import { seedDatabase } from "../Services/seedData.js";
import { syncAllUsersStats, syncUserStats } from "../Services/syncUserStats.js";

function slugifyVietnamese(text = "") {
  return String(text)
    .toLocaleLowerCase("vi-VN")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

async function recalculatePackageScores(packageId) {
  if (!packageId) return;
  const sets = await QuestionSet.find({ packageId, status: "active" }).select("_id").lean();
  let totalQuestions = 0;

  for (const setItem of sets) {
    const qCount = await Question.countDocuments({ questionSetId: setItem._id });
    await QuestionSet.updateOne({ _id: setItem._id }, { $set: { score: qCount } });
    totalQuestions += qCount;
  }

  await Package.updateOne(
    { _id: packageId },
    {
      $set: {
        totalScore: totalQuestions,
        estimatedTime: Math.max(5, Math.round(totalQuestions * 1.5))
      }
    }
  );
}

export async function syncDatabase(_request, response) {
  await seedDatabase();
  const stats = await syncAllUsersStats();

  const [students, admins, packages, questionSets, questions, materials, attempts] = await Promise.all([
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "admin" }),
    Package.countDocuments({}),
    QuestionSet.countDocuments({}),
    Question.countDocuments({}),
    StudyMaterial.countDocuments({}),
    Attempt.countDocuments({})
  ]);

  response.json({
    message: "Đã đồng bộ cơ sở dữ liệu giữa Quản trị và Học viên.",
    syncedAt: new Date(),
    totals: {
      students,
      admins,
      packages,
      questionSets,
      questions,
      materials,
      rankings: stats.rankingsCount,
      progress: stats.progressCount,
      attempts
    }
  });
}

export async function listAdminUsers(_request, response) {
  const users = await User.find({})
    .sort({ role: 1, totalScore: -1, createdAt: -1 })
    .select("name fullName email role status totalScore createdAt")
    .lean();

  const userIds = users.map((u) => u._id);
  const rankingDocs = await Ranking.find({ userId: { $in: userIds } })
    .select("userId completedSets completedPackages")
    .lean();
  const rankingMap = new Map(rankingDocs.map((r) => [String(r.userId), r]));

  response.json(
    users.map((user) => {
      const rankDoc = rankingMap.get(String(user._id));
      return {
        id: user._id.toString(),
        name: user.name || user.fullName || "Chưa đặt tên",
        email: user.email,
        role: user.role,
        status: user.status || "active",
        totalScore: Number(user.totalScore) || 0,
        completedSets: rankDoc?.completedSets || 0,
        completedPackages: rankDoc?.completedPackages || 0,
        createdAt: user.createdAt
      };
    })
  );
}

export async function updateAdminUser(request, response) {
  const { userId } = request.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return response.status(400).json({ message: "Mã tài khoản không hợp lệ." });
  }

  const { status, role } = request.body || {};
  if (String(request.user.sub) === String(userId)) {
    if (status === "locked" || role === "student") {
      return response.status(400).json({ message: "Không thể tự khoá hoặc hạ quyền tài khoản đang đăng nhập." });
    }
  }

  const updates = {};
  if (status !== undefined) {
    if (!["active", "locked"].includes(status)) {
      return response.status(400).json({ message: "Trạng thái tài khoản không hợp lệ." });
    }
    updates.status = status;
  }
  if (role !== undefined) {
    if (!["student", "admin"].includes(role)) {
      return response.status(400).json({ message: "Vai trò không hợp lệ." });
    }
    updates.role = role;
  }

  const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true })
    .select("name fullName email role status totalScore createdAt")
    .lean();

  if (!user) {
    return response.status(404).json({ message: "Không tìm thấy tài khoản." });
  }

  if (user.role === "admin") {
    await Ranking.deleteOne({ userId: user._id });
  } else {
    await syncUserStats(user._id);
  }

  response.json({
    id: user._id.toString(),
    name: user.name || user.fullName,
    email: user.email,
    role: user.role,
    status: user.status || "active",
    totalScore: Number(user.totalScore) || 0,
    createdAt: user.createdAt
  });
}

export async function listAdminPackages(_request, response) {
  const packages = await Package.find({})
    .populate("categoryId", "name")
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const packageIds = packages.map((p) => p._id);
  const questionSets = await QuestionSet.find({ packageId: { $in: packageIds } })
    .sort({ sequenceOrder: 1, order: 1, _id: 1 })
    .lean();

  const setIds = questionSets.map((s) => s._id);
  const questions = await Question.find({ questionSetId: { $in: setIds } })
    .select("_id questionSetId content prompt options answerIndex explanation difficulty sequenceOrder")
    .sort({ sequenceOrder: 1, order: 1, _id: 1 })
    .lean();

  const questionsBySet = new Map();
  for (const q of questions) {
    const key = String(q.questionSetId);
    const list = questionsBySet.get(key) || [];
    list.push({
      _id: q._id,
      content: q.content || q.prompt,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation || "",
      difficulty: q.difficulty || "medium"
    });
    questionsBySet.set(key, list);
  }

  const setsByPackage = new Map();
  for (const s of questionSets) {
    const key = String(s.packageId);
    const list = setsByPackage.get(key) || [];
    const setQuestions = questionsBySet.get(String(s._id)) || [];
    list.push({
      ...s,
      questionCount: setQuestions.length,
      questions: setQuestions
    });
    setsByPackage.set(key, list);
  }

  response.json(
    packages.map((pkg) => {
      const sets = setsByPackage.get(String(pkg._id)) || [];
      return {
        ...pkg,
        category: pkg.categoryId?.name || "Lịch sử Việt Nam",
        questionSetCount: sets.length,
        questionCount: sets.reduce((sum, s) => sum + s.questionCount, 0),
        questionSets: sets
      };
    })
  );
}

export async function createAdminQuestion(request, response) {
  const { questionSetId, content, options, answerIndex, explanation, difficulty } = request.body || {};

  if (!mongoose.Types.ObjectId.isValid(questionSetId)) {
    return response.status(400).json({ message: "Chặng câu hỏi không hợp lệ." });
  }
  if (typeof content !== "string" || content.trim().length < 5) {
    return response.status(400).json({ message: "Nội dung câu hỏi cần ít nhất 5 ký tự." });
  }
  if (!Array.isArray(options) || options.length !== 4 || options.some((opt) => typeof opt !== "string" || !opt.trim())) {
    return response.status(400).json({ message: "Phải có đúng 4 đáp án hợp lệ." });
  }
  const parsedAnswer = Number(answerIndex);
  if (!Number.isInteger(parsedAnswer) || parsedAnswer < 0 || parsedAnswer > 3) {
    return response.status(400).json({ message: "Đáp án đúng phải nằm trong khoảng A–D." });
  }

  const questionSet = await QuestionSet.findById(questionSetId).lean();
  if (!questionSet) {
    return response.status(404).json({ message: "Không tìm thấy bộ câu hỏi." });
  }

  const existingCount = await Question.countDocuments({ questionSetId: questionSet._id });
  const created = await Question.create({
    questionSetId: questionSet._id,
    content: content.trim(),
    prompt: content.trim(),
    options: options.map((opt) => opt.trim()),
    correctAnswer: parsedAnswer,
    answerIndex: parsedAnswer,
    explanation: typeof explanation === "string" ? explanation.trim() : "",
    difficulty: ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium",
    score: 1,
    sequenceOrder: existingCount,
    order: existingCount
  });

  await recalculatePackageScores(questionSet.packageId);

  response.status(201).json({
    _id: created._id,
    content: created.content,
    options: created.options,
    answerIndex: created.answerIndex,
    explanation: created.explanation,
    difficulty: created.difficulty
  });
}

export async function deleteAdminQuestion(request, response) {
  const { questionId } = request.params;
  if (!mongoose.Types.ObjectId.isValid(questionId)) {
    return response.status(400).json({ message: "Mã câu hỏi không hợp lệ." });
  }

  const question = await Question.findByIdAndDelete(questionId).lean();
  if (!question) {
    return response.status(404).json({ message: "Không tìm thấy câu hỏi." });
  }

  const questionSet = question.questionSetId
    ? await QuestionSet.findById(question.questionSetId).select("packageId").lean()
    : null;
  if (questionSet?.packageId) {
    await recalculatePackageScores(questionSet.packageId);
  }

  response.json({ message: "Đã xóa câu hỏi." });
}

export async function listAdminMaterials(_request, response) {
  const materials = await StudyMaterial.find({})
    .populate("packageId", "name")
    .sort({ order: 1, createdAt: -1 })
    .lean();

  response.json(
    materials.map((m) => ({
      _id: m._id,
      slug: m.slug,
      title: m.title,
      period: m.period,
      summary: m.summary,
      readMinutes: m.readMinutes,
      packageId: m.packageId?._id || null,
      packageName: m.packageId?.name || "",
      timelineCount: m.timeline?.length || 0,
      sectionCount: m.sections?.length || 0,
      keyFigureCount: m.keyFigures?.length || 0,
      status: m.status
    }))
  );
}

export async function createAdminMaterial(request, response) {
  const { title, period, summary, packageId, readMinutes, timelineText, sectionHeading, sectionContent, examTipsText } = request.body || {};

  if (typeof title !== "string" || title.trim().length < 3) {
    return response.status(400).json({ message: "Tiêu đề tài liệu cần ít nhất 3 ký tự." });
  }
  if (typeof period !== "string" || period.trim().length < 2) {
    return response.status(400).json({ message: "Vui lòng nhập thời kỳ lịch sử." });
  }

  const baseSlug = slugifyVietnamese(title) || `tai-lieu-${Date.now()}`;
  let slug = baseSlug;
  let suffix = 1;
  while (await StudyMaterial.exists({ slug })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  const timeline = String(timelineText || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [year = "", eventTitle = "", detail = ""] = line.split("|").map((part) => part.trim());
      if (!year || !eventTitle) return null;
      return { year, title: eventTitle, detail };
    })
    .filter(Boolean);

  const sections = sectionHeading?.trim() || sectionContent?.trim()
    ? [{
        heading: (sectionHeading || "Nội dung trọng tâm").trim(),
        content: (sectionContent || summary || "").trim(),
        bullets: []
      }]
    : [];

  const examTips = String(examTipsText || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const validPackageId = packageId && mongoose.Types.ObjectId.isValid(packageId) ? packageId : null;
  const order = await StudyMaterial.countDocuments({});

  const created = await StudyMaterial.create({
    slug,
    packageId: validPackageId,
    title: title.trim(),
    period: period.trim(),
    summary: typeof summary === "string" ? summary.trim() : "",
    readMinutes: Math.max(1, Number(readMinutes) || 5),
    timeline,
    sections,
    keyFigures: [],
    examTips,
    order,
    status: "active"
  });

  response.status(201).json(created);
}

export async function deleteAdminMaterial(request, response) {
  const { materialId } = request.params;
  if (!mongoose.Types.ObjectId.isValid(materialId)) {
    return response.status(400).json({ message: "Mã tài liệu không hợp lệ." });
  }

  const deleted = await StudyMaterial.findByIdAndDelete(materialId).lean();
  if (!deleted) {
    return response.status(404).json({ message: "Không tìm thấy tài liệu." });
  }

  response.json({ message: "Đã xóa tài liệu ôn tập." });
}
