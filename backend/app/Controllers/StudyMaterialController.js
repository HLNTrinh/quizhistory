import mongoose from "mongoose";
import StudyMaterial from "../Models/StudyMaterial.js";

function normalizeVietnamese(value = "") {
  return String(value)
    .toLocaleLowerCase("vi-VN")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function formatMaterial(material) {
  const pkg = material.packageId && typeof material.packageId === "object" && "_id" in material.packageId
    ? material.packageId
    : null;
  const cat = material.categoryId && typeof material.categoryId === "object" && "_id" in material.categoryId
    ? material.categoryId
    : null;

  return {
    ...material,
    package: pkg,
    category: cat?.name || material.period,
    timelineCount: Array.isArray(material.timeline) ? material.timeline.length : 0,
    sectionCount: Array.isArray(material.sections) ? material.sections.length : 0,
    keyFigureCount: Array.isArray(material.keyFigures) ? material.keyFigures.length : 0
  };
}

function matchesSearch(material, normalizedQuery) {
  if (!normalizedQuery) return true;
  const parts = [
    material.title,
    material.period,
    material.summary,
    ...(material.timeline || []).flatMap((item) => [item.year, item.title, item.detail]),
    ...(material.sections || []).flatMap((item) => [item.heading, item.content, ...(item.bullets || [])]),
    ...(material.keyFigures || []).flatMap((item) => [item.name, item.role, item.contribution])
  ];
  return normalizeVietnamese(parts.filter(Boolean).join(" ")).includes(normalizedQuery);
}

export async function listStudyMaterials(request, response) {
  const filter = { status: "active" };
  if (typeof request.query.period === "string" && request.query.period.trim()) {
    filter.period = request.query.period.trim();
  }
  if (typeof request.query.packageId === "string" && mongoose.Types.ObjectId.isValid(request.query.packageId)) {
    filter.packageId = request.query.packageId;
  }

  const materials = await StudyMaterial.find(filter)
    .populate("packageId", "name estimatedTime totalScore")
    .populate("categoryId", "name")
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const normalizedQuery = typeof request.query.q === "string"
    ? normalizeVietnamese(request.query.q.trim())
    : "";

  const filtered = normalizedQuery
    ? materials.filter((item) => matchesSearch(item, normalizedQuery))
    : materials;

  response.json(filtered.map(formatMaterial));
}

export async function getStudyMaterialDetails(request, response) {
  const { idOrSlug } = request.params;
  const query = mongoose.Types.ObjectId.isValid(idOrSlug)
    ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug.toLowerCase() }], status: "active" }
    : { slug: String(idOrSlug).trim().toLowerCase(), status: "active" };

  const material = await StudyMaterial.findOne(query)
    .populate("packageId", "name description estimatedTime totalScore")
    .populate("categoryId", "name")
    .lean();

  if (!material) {
    return response.status(404).json({ message: "Không tìm thấy tài liệu ôn tập." });
  }

  const relatedMaterials = await StudyMaterial.find({
    status: "active",
    _id: { $ne: material._id }
  })
    .select("_id slug title period readMinutes coverImage packageId order")
    .sort({ order: 1, createdAt: 1 })
    .lean();

  response.json({
    ...formatMaterial(material),
    relatedMaterials
  });
}
