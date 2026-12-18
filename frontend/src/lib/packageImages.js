export const PACKAGE_COVER_IMAGES = {
  "Buổi đầu dựng nước": "/assets/images/packages/van-lang-au-lac.jpg",
  "Giành lại độc lập": "/assets/images/packages/gianh-lai-doc-lap.jpg",
  "Đại Việt thời Lý - Trần": "/assets/images/packages/dai-viet-ly-tran.jpg",
  "Khởi nghĩa Lam Sơn và triều Lê sơ": "/assets/images/packages/lam-son-le-so.jpg",
  "Tây Sơn và thống nhất đất nước": "/assets/images/packages/tay-son-thong-nhat.jpg",
  "Kháng chiến chống Pháp và phong trào yêu nước": "/assets/images/packages/khang-chien-chong-phap.jpg",
  "Việt Nam hiện đại": "/assets/images/packages/viet-nam-hien-dai.jpg",
  "Xây dựng, bảo vệ Tổ quốc và Đổi mới": "/assets/images/packages/xay-dung-doi-moi.jpg"
};

export function getPackageCoverImage(pkg) {
  if (!pkg) return "";
  return PACKAGE_COVER_IMAGES[pkg.name] || pkg.image || "";
}
