import Attempt from "../Models/Attempt.js";
import Progress from "../Models/Progress.js";
import QuestionSet from "../Models/QuestionSet.js";
import Ranking from "../Models/Ranking.js";
import User from "../Models/User.js";

export async function syncUserStats(userId) {
  if (!userId) return null;

  const [attempts, allActiveSets] = await Promise.all([
    Attempt.find({ userId, status: { $nin: ["abandoned", "in_progress"] } })
      .select("questionSetId score completedAt createdAt")
      .lean(),
    QuestionSet.find({ status: "active" })
      .select("_id packageId sequenceOrder order")
      .sort({ sequenceOrder: 1, order: 1, _id: 1 })
      .lean()
  ]);

  const setById = new Map(allActiveSets.map((s) => [String(s._id), s]));
  const setsByPackage = new Map();
  for (const s of allActiveSets) {
    const pkgKey = String(s.packageId);
    const list = setsByPackage.get(pkgKey) || [];
    list.push(s);
    setsByPackage.set(pkgKey, list);
  }

  let totalScore = 0;
  const completedSetIds = new Set();
  const completedPackageIds = new Set();
  const scoreByPackage = new Map();

  for (const attempt of attempts) {
    const score = Number(attempt.score) || 0;
    totalScore += score;
    if (!attempt.questionSetId) continue;

    const setIdStr = String(attempt.questionSetId);
    completedSetIds.add(setIdStr);

    const setDoc = setById.get(setIdStr);
    if (setDoc?.packageId) {
      const pkgKey = String(setDoc.packageId);
      completedPackageIds.add(pkgKey);
      scoreByPackage.set(pkgKey, (scoreByPackage.get(pkgKey) || 0) + score);
    }
  }

  await Promise.all([
    User.updateOne({ _id: userId }, { $set: { totalScore } }),
    Ranking.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          totalScore,
          completedSets: completedSetIds.size,
          completedPackages: completedPackageIds.size,
          updatedAt: new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
  ]);

  for (const [pkgKey, setsInPackage] of setsByPackage.entries()) {
    const doneIds = setsInPackage
      .filter((s) => completedSetIds.has(String(s._id)))
      .map((s) => s._id);

    if (!doneIds.length) continue;

    const totalSets = setsInPackage.length;
    const completedSetsCount = doneIds.length;
    const nextIdx = setsInPackage.findIndex((s) => !completedSetIds.has(String(s._id)));
    const unlockedSets = setsInPackage
      .filter((_, idx) => idx === nextIdx || completedSetIds.has(String(setsInPackage[idx]._id)))
      .map((s) => s._id);
    const currentSetId = nextIdx >= 0 ? setsInPackage[nextIdx]._id : setsInPackage[totalSets - 1]._id;
    const completionPercent = totalSets ? Math.round((completedSetsCount / totalSets) * 100) : 0;
    const status = completedSetsCount >= totalSets ? "completed" : "in_progress";

    await Progress.findOneAndUpdate(
      { userId, packageId: pkgKey },
      {
        $set: {
          userId,
          packageId: pkgKey,
          completedSets: doneIds,
          currentSetId,
          currentSet: currentSetId,
          unlockedSets,
          completedSetsCount,
          totalSets,
          totalScore: scoreByPackage.get(pkgKey) || 0,
          completionPercent,
          status
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  return {
    totalScore,
    completedSets: completedSetIds.size,
    completedPackages: completedPackageIds.size
  };
}

export async function syncAllUsersStats() {
  const students = await User.find({ role: { $ne: "admin" } }).select("_id").lean();
  const studentIds = students.map((u) => u._id);

  await Ranking.deleteMany({ userId: { $nin: studentIds } });

  for (const student of students) {
    await syncUserStats(student._id);
  }

  const [rankingsCount, progressCount] = await Promise.all([
    Ranking.countDocuments(),
    Progress.countDocuments()
  ]);

  return {
    syncedUsers: students.length,
    rankingsCount,
    progressCount
  };
}
