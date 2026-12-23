import mongoose from "mongoose";

const timelineItemSchema = new mongoose.Schema({
  year: { type: String, required: true, trim: true, maxlength: 80 },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  detail: { type: String, default: "", trim: true, maxlength: 1000 }
}, { _id: false });

const sectionSchema = new mongoose.Schema({
  heading: { type: String, required: true, trim: true, maxlength: 180 },
  content: { type: String, default: "", trim: true, maxlength: 3000 },
  bullets: { type: [String], default: [] }
}, { _id: false });

const keyFigureSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 140 },
  role: { type: String, default: "", trim: true, maxlength: 160 },
  contribution: { type: String, default: "", trim: true, maxlength: 1000 }
}, { _id: false });

const studyMaterialSchema = new mongoose.Schema({
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
  packageId: { type: mongoose.Schema.Types.ObjectId, ref: "Package", default: null },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  period: { type: String, required: true, trim: true, maxlength: 120 },
  summary: { type: String, default: "", trim: true, maxlength: 1000 },
  readMinutes: { type: Number, min: 1, default: 5 },
  difficulty: { type: String, default: "medium", trim: true },
  coverImage: { type: String, default: "", trim: true },
  timeline: { type: [timelineItemSchema], default: [] },
  sections: { type: [sectionSchema], default: [] },
  keyFigures: { type: [keyFigureSchema], default: [] },
  examTips: { type: [String], default: [] },
  order: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ["draft", "active", "inactive"], default: "active" }
}, { timestamps: true, collection: "studyMaterials" });

studyMaterialSchema.index({ slug: 1 }, { unique: true });
studyMaterialSchema.index({ packageId: 1 });
studyMaterialSchema.index({ status: 1, order: 1 });

export default mongoose.model("StudyMaterial", studyMaterialSchema);
