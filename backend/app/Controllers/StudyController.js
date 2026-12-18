import mongoose from "mongoose";
import Attempt from "../Models/Attempt.js";
import Package from "../Models/Package.js";
import Question from "../Models/Question.js";
import User from "../Models/User.js";
import { computeUserMistakeStats } from "./ReviewController.js";

export async function getLeaderboard(request, response) {
  const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
  const pageSize = 10;
  const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 80) : "";
  const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const userId = request.user.sub;

  const [result] = await User.aggregate([
    { $match: { role: { $ne: "admin" }, status: { $ne: "locked" } } },
    {
      $lookup: {
        from: "attempts",
        let: { uid: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: [{ $ifNull: ["$userId", "$user"] }, "$$uid"] },
                  { $not: { $in: ["$status", ["abandoned", "in_progress"]] } }
                ]
              }
            }
          }
        ],
        as: "userAttempts"
      }
    },
    {
      $addFields: {
        totalScore: { $sum: "$userAttempts.score" },
        attempts: { $size: "$userAttempts" },
        questionSetIds: {
          $setUnion: [
            {
              $filter: {
                input: "$userAttempts.questionSetId",
                as: "questionSetId",
                cond: { $ne: ["$$questionSetId", null] }
              }
            },
            []
          ]
        }
      }
    },
    {
      $lookup: {
        from: "questionSets",
        localField: "questionSetIds",
        foreignField: "_id",
        as: "questionSets"
      }
    },
    {
      $project: {
        _id: 0,
        userId: "$_id",
        name: { $ifNull: ["$name", "$fullName"] },
        avatar: { $ifNull: ["$avatar", ""] },
        totalScore: 1,
        completedSets: { $size: "$questionSetIds" },
        completedPackages: {
          $size: {
            $setUnion: [
              { $map: { input: "$questionSets", as: "questionSet", in: "$$questionSet.packageId" } },
              []
            ]
          }
        },
        attempts: 1
      }
    },
    {
      $setWindowFields: {
        sortBy: { totalScore: -1 },
        output: { rank: { $rank: {} } }
      }
    },
    {
      $facet: {
        entries: [
          ...(escapedSearch ? [{ $match: { name: { $regex: escapedSearch, $options: "i" } } }] : []),
          { $sort: { rank: 1, completedSets: -1, attempts: -1, name: 1 } },
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize }
        ],
        podium: [
          { $sort: { rank: 1, completedSets: -1, attempts: -1, name: 1 } },
          { $limit: 3 }
        ],
        chartTop: [
          { $sort: { rank: 1, completedSets: -1, attempts: -1, name: 1 } },
          { $limit: 8 }
        ],
        currentUser: [{ $match: { userId: new mongoose.Types.ObjectId(userId) } }],
        total: [
          ...(escapedSearch ? [{ $match: { name: { $regex: escapedSearch, $options: "i" } } }] : []),
          { $count: "count" }
        ]
      }
    }
  ]);

  const total = result?.total[0]?.count || 0;
  response.json({
    entries: result?.entries || [],
    podium: result?.podium || [],
    chartTop: result?.chartTop || [],
    currentUser: result?.currentUser[0] || null,
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize)
  });
}

export async function getDashboard(request, response) {
  const userId = request.user.sub;
  const [questionCount, packageCount, attempts, recentAttempts, mistakeStats] = await Promise.all([
    Question.countDocuments(),
    Package.countDocuments({ status: "active" }),
    Attempt.find({ userId, status: "completed" }).select("score correctAnswers totalQuestions").lean(),
    Attempt.find({ userId, status: { $ne: "abandoned" } })
      .populate("questionSetId", "name")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    computeUserMistakeStats(userId)
  ]);

  const answered = attempts.reduce((total, attempt) => total + attempt.totalQuestions, 0);
  const correct = attempts.reduce((total, attempt) => total + attempt.correctAnswers, 0);

  response.json({
    questionCount,
    packageCount,
    attempts: attempts.length,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    pendingMistakesCount: mistakeStats.summary.pendingCount,
    recentAttempts
  });
}

