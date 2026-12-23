import mongoose from "mongoose";

const gameScoreSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  mode: { type: String, enum: ["blitz", "match", "timeline"], required: true },
  level: { type: Number, min: 1, max: 3, default: 1 },
  score: { type: Number, min: 0, required: true },
  maxCombo: { type: Number, min: 0, default: 0 },
  correctCount: { type: Number, min: 0, default: 0 },
  totalCount: { type: Number, min: 0, default: 0 },
  timeSpent: { type: Number, min: 0, default: 0 }
}, { timestamps: true, collection: "gameScores" });

gameScoreSchema.index({ mode: 1, score: -1, createdAt: 1 });
gameScoreSchema.index({ userId: 1, mode: 1, score: -1 });
gameScoreSchema.index({ userId: 1, mode: 1, level: 1, score: -1 });

export default mongoose.model("GameScore", gameScoreSchema);
