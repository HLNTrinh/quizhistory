export default function BrandMark({ small = false }) {
  return (
    <span className={`brand-mark ${small ? "brand-mark-small" : ""}`}>
      <img
        className="brand-mark-img"
        src="/assets/images/logo-emblem.png"
        alt="Logo Sử Ký"
      />
    </span>
  );
}
