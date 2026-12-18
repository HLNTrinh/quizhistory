import bcrypt from "bcryptjs";
import Attempt from "../Models/Attempt.js";
import Category from "../Models/Category.js";
import Package from "../Models/Package.js";
import Question from "../Models/Question.js";
import QuestionSet from "../Models/QuestionSet.js";
import StudyMaterial from "../Models/StudyMaterial.js";
import User from "../Models/User.js";
import { curriculum } from "./curriculumData.js";
import { syncAllUsersStats } from "./syncUserStats.js";

const LEGACY_COVER_IMAGES = new Set([
  "/assets/images/iv.png",
  "/assets/images/daiviet.jpg",
  "/assets/images/lytran.jpg",
  "/assets/images/old-document.png",
  "/assets/images/old-province-map.png",
  "/assets/images/su1.jpg",
  "/assets/images/vnhd.jpg",
  "/assets/images/su2.jpg"
]);

async function syncPackage(lesson, categoryId, order) {
  let learningPackage = await Package.findOne({ name: lesson.title });
  if (!learningPackage) {
    learningPackage = await Package.create({
      categoryId,
      name: lesson.title,
      description: lesson.summary,
      image: lesson.coverImage || "",
      difficulty: lesson.difficulty || "medium",
      order,
      totalScore: 0,
      estimatedTime: 10,
      status: "active"
    });
  } else {
    learningPackage.categoryId = categoryId;
    learningPackage.description = lesson.summary;
    if ((!learningPackage.image || LEGACY_COVER_IMAGES.has(learningPackage.image)) && lesson.coverImage) {
      learningPackage.image = lesson.coverImage;
    }
    learningPackage.difficulty = lesson.difficulty || learningPackage.difficulty || "medium";
    learningPackage.order = order;
    learningPackage.status = "active";
    await learningPackage.save();
  }
  return learningPackage;
}

async function syncQuestionSet(learningPackageId, lesson, setDef, setIndex) {
  let questionSet = await QuestionSet.findOne({
    packageId: learningPackageId,
    $or: [{ sequenceOrder: setIndex }, { order: setIndex }]
  });

  const unlockCondition = setIndex === 0 ? null : { type: "complete_previous_set" };
  if (!questionSet) {
    questionSet = await QuestionSet.create({
      packageId: learningPackageId,
      name: setDef.name.slice(0, 120),
      description: (setDef.description || lesson.summary).slice(0, 2000),
      sequenceOrder: setIndex,
      order: setIndex,
      difficulty: setDef.difficulty || lesson.difficulty || "medium",
      score: setDef.questions.length,
      timeLimit: 0,
      unlockCondition,
      status: "active"
    });
  } else {
    questionSet.name = setDef.name.slice(0, 120);
    questionSet.description = (setDef.description || lesson.summary).slice(0, 2000);
    questionSet.sequenceOrder = setIndex;
    questionSet.order = setIndex;
    questionSet.difficulty = setDef.difficulty || lesson.difficulty || "medium";
    questionSet.timeLimit = 0;
    questionSet.unlockCondition = unlockCondition;
    questionSet.status = "active";
    await questionSet.save();
  }

  for (const [qIndex, question] of setDef.questions.entries()) {
    const existingQuestion = await Question.findOne({
      questionSetId: questionSet._id,
      $or: [{ content: question.prompt }, { prompt: question.prompt }]
    });

    if (!existingQuestion) {
      await Question.create({
        questionSetId: questionSet._id,
        content: question.prompt,
        prompt: question.prompt,
        options: question.options,
        correctAnswer: question.answerIndex,
        answerIndex: question.answerIndex,
        explanation: question.explanation,
        difficulty: question.difficulty || setDef.difficulty || lesson.difficulty || "medium",
        score: question.score ?? 1,
        sequenceOrder: qIndex,
        order: qIndex
      });
    } else {
      existingQuestion.sequenceOrder = qIndex;
      existingQuestion.order = qIndex;
      if (!existingQuestion.explanation && question.explanation) {
        existingQuestion.explanation = question.explanation;
      }
      await existingQuestion.save();
    }
  }

  const questionCount = await Question.countDocuments({ questionSetId: questionSet._id });
  if (questionSet.score !== questionCount) {
    questionSet.score = questionCount;
    await questionSet.save();
  }
  return questionCount;
}

export async function seedDatabase() {
  for (const [order, lesson] of curriculum.entries()) {
    const category = await Category.findOneAndUpdate(
      { name: lesson.period },
      {
        $setOnInsert: {
          name: lesson.period,
          description: `Giai đoạn lịch sử: ${lesson.period}`,
          image: lesson.coverImage || "",
          status: "active"
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const learningPackage = await syncPackage(lesson, category._id, order);

    let totalQuestions = 0;
    for (const [setIndex, setDef] of lesson.questionSets.entries()) {
      totalQuestions += await syncQuestionSet(learningPackage._id, lesson, setDef, setIndex);
    }

    learningPackage.totalScore = totalQuestions;
    learningPackage.estimatedTime = Math.max(5, Math.round(totalQuestions * 1.5));
    await learningPackage.save();

    await StudyMaterial.findOneAndUpdate(
      { slug: lesson.slug },
      {
        $set: {
          slug: lesson.slug,
          packageId: learningPackage._id,
          categoryId: category._id,
          title: lesson.title,
          period: lesson.period,
          summary: lesson.material.summary,
          readMinutes: lesson.readMinutes || 5,
          difficulty: lesson.difficulty || "medium",
          coverImage: lesson.coverImage || "",
          timeline: lesson.material.timeline,
          sections: lesson.material.sections,
          keyFigures: lesson.material.keyFigures,
          examTips: lesson.material.examTips,
          order,
          status: "active"
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  await repairLegacyAttempts();
  await seedDemoLeaderboard();
  await ensureDefaultAdmin();
  await syncAllUsersStats();
}

async function ensureDefaultAdmin() {
  if (await User.exists({ role: "admin" })) return;
  await User.create({
    name: "Quản trị viên Sử Ký",
    email: "admin@suky.edu.vn",
    passwordHash: await bcrypt.hash("Admin@123456", 12),
    role: "admin",
    status: "active"
  });
}

function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function repairLegacyAttempts() {
  const brokenAttempts = await Attempt.find({
    $or: [
      { userId: { $exists: false } },
      { userId: null },
      { questionSetId: { $exists: false } },
      { questionSetId: null },
      { status: { $exists: false } }
    ]
  }).lean();

  if (!brokenAttempts.length) return;

  const fallbackSet = await QuestionSet.findOne({ status: "active" })
    .sort({ sequenceOrder: 1, order: 1, _id: 1 })
    .select("_id")
    .lean();

  for (const attempt of brokenAttempts) {
    let userId = attempt.userId || attempt.user || null;
    if (!userId && attempt.studentName) {
      const pattern = new RegExp(`^${escapeRegex(attempt.studentName.trim())}$`, "i");
      const matchedUser = await User.findOne({
        $or: [{ name: pattern }, { fullName: pattern }]
      })
        .select("_id")
        .lean();
      userId = matchedUser?._id || null;
    }

    const questionSetId = attempt.questionSetId || fallbackSet?._id || null;
    if (!userId || !questionSetId) continue;

    const totalQuestions = Number(attempt.totalQuestions) || attempt.answers?.length || 0;
    const score = Number(attempt.score) || 0;
    const correctAnswers = Number(attempt.correctAnswers) || score;

    await Attempt.updateOne(
      { _id: attempt._id },
      {
        $set: {
          userId,
          questionSetId,
          correctAnswers,
          wrongAnswers: Math.max(0, totalQuestions - correctAnswers),
          accuracy: totalQuestions ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
          completedAt: attempt.completedAt || attempt.createdAt || new Date(),
          status: attempt.status === "abandoned" ? "abandoned" : "completed"
        }
      }
    );
  }
}

const demoStudents = [
  { name: "Nguyễn Gia Huy", email: "nguyengiahuy.demo@suky.edu.vn", setCount: 10, missEvery: 0 },
  { name: "Trần Minh Anh", email: "tranminhanh.demo@suky.edu.vn", setCount: 9, missEvery: 14 },
  { name: "Lê Hoàng Nam", email: "lehoangnam.demo@suky.edu.vn", setCount: 8, missEvery: 10 },
  { name: "Phạm Khánh Linh", email: "phamkhanhlinh.demo@suky.edu.vn", setCount: 7, missEvery: 8 },
  { name: "Vũ Thành Đạt", email: "vuthanhdat.demo@suky.edu.vn", setCount: 6, missEvery: 7 },
  { name: "Hoàng Ngọc Mai", email: "hoangngocmai.demo@suky.edu.vn", setCount: 5, missEvery: 6 },
  { name: "Đặng Quốc Bảo", email: "dangquocbao.demo@suky.edu.vn", setCount: 4, missEvery: 5 },
  { name: "Bùi Hải Anh", email: "buihaianh.demo@suky.edu.vn", setCount: 3, missEvery: 4 }
];

async function seedDemoLeaderboard() {
  const packages = await Package.find({ status: "active" })
    .sort({ order: 1, _id: 1 })
    .select("_id")
    .lean();
  if (!packages.length) return;

  const packageOrder = new Map(packages.map((pkg, idx) => [String(pkg._id), idx]));
  const allSets = await QuestionSet.find({
    packageId: { $in: packages.map((p) => p._id) },
    status: "active"
  })
    .sort({ sequenceOrder: 1, order: 1, _id: 1 })
    .lean();
  if (!allSets.length) return;

  allSets.sort((a, b) => {
    const pkgDiff = (packageOrder.get(String(a.packageId)) ?? 99) - (packageOrder.get(String(b.packageId)) ?? 99);
    if (pkgDiff !== 0) return pkgDiff;
    return (a.sequenceOrder ?? a.order ?? 0) - (b.sequenceOrder ?? b.order ?? 0);
  });

  const questionsBySetId = new Map();
  const questions = await Question.find({ questionSetId: { $in: allSets.map((s) => s._id) } })
    .select("_id questionSetId options answerIndex")
    .sort({ sequenceOrder: 1, order: 1, _id: 1 })
    .lean();

  for (const question of questions) {
    const key = String(question.questionSetId);
    const list = questionsBySetId.get(key) || [];
    list.push(question);
    questionsBySetId.set(key, list);
  }

  let sharedPasswordHash = null;

  for (const [studentIdx, demo] of demoStudents.entries()) {
    let user = await User.findOne({ email: demo.email }).select("_id name").lean();
    if (!user) {
      if (!sharedPasswordHash) {
        sharedPasswordHash = await bcrypt.hash("SuKyDemo@2026", 10);
      }
      const created = await User.create({
        name: demo.name,
        email: demo.email,
        passwordHash: sharedPasswordHash,
        role: "student",
        status: "active"
      });
      user = { _id: created._id, name: created.name };
    }

    if (await Attempt.exists({ userId: user._id })) continue;

    const targetSets = allSets.slice(0, demo.setCount);
    let questionCounter = 0;

    for (const [setIdx, setItem] of targetSets.entries()) {
      const setQuestions = questionsBySetId.get(String(setItem._id)) || [];
      if (!setQuestions.length) continue;

      const answers = [];
      let score = 0;

      for (const question of setQuestions) {
        questionCounter += 1;
        const shouldMiss = demo.missEvery > 0 && questionCounter % demo.missEvery === 0;
        const correctIdx = Number.isInteger(question.answerIndex) ? question.answerIndex : 0;
        const selectedIndex = shouldMiss ? (correctIdx + 1) % 4 : correctIdx;
        if (selectedIndex === correctIdx) score += 1;
        answers.push({ question: question._id, selectedIndex });
      }

      const completedAt = new Date(Date.now() - (studentIdx * 3 + setIdx + 1) * 3600 * 1000);
      await Attempt.create({
        userId: user._id,
        questionSetId: setItem._id,
        studentName: user.name,
        answers,
        score,
        correctAnswers: score,
        wrongAnswers: setQuestions.length - score,
        totalQuestions: setQuestions.length,
        timeSpent: setQuestions.length * 18,
        status: "completed",
        completedAt
      });
    }
  }
}
