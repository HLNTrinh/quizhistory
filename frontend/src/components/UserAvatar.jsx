import { useEffect, useState } from "react";

function getInitials(name = "", mode = "last") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "S";
  if (mode === "pair") {
    return parts.slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi-VN") || "S";
  }
  return parts.at(-1)?.[0]?.toLocaleUpperCase("vi-VN") || "S";
}

export default function UserAvatar({ name = "", avatar = "", className = "", initialsMode = "last" }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatar]);

  if (avatar && !imgError) {
    return (
      <span className={className}>
        <img
          src={avatar}
          alt={name || "Ảnh đại diện"}
          className="user-avatar-img"
          onError={() => setImgError(true)}
        />
      </span>
    );
  }

  return <span className={className}>{getInitials(name, initialsMode)}</span>;
}
