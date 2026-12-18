import mongoose from "mongoose";

const mistakeProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
  resolvedAt: { type: Date, required: true, default: Date.now },
  reviewCount: { type: Number, min: 1, default: 1 }
}, { timestamps: true, collection: "mistakeProgress" });

mistakeProgressSchema.index({ userId: 1, questionId: 1 }, { unique: true });

export default mongoose.model("MistakeProgress", mistakeProgressSchema);
