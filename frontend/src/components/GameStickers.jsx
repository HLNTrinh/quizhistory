import { useId } from "react";

export const STICKER_CATALOG = [
  {
    id: "lac-bird",
    name: "Bé Chim Lạc",
    title: "Linh vật khởi đầu",
    moodQuote: "Cùng bay qua ngàn năm sử Việt nha!",
    unlockHint: "Tặng sẵn cho sĩ tử mới",
    accent: "#1d4ed8",
    bg: "#eff6ff"
  },
  {
    id: "lotus-bun",
    name: "Bé Hoa Sen Hồng",
    title: "Người mở màn",
    moodQuote: "Chăm chỉ một chút là giỏi ngay!",
    unlockHint: "Hoàn thành trận chơi đầu tiên",
    accent: "#db2777",
    bg: "#fdf2f8"
  },
  {
    id: "hourglass-star",
    name: "Bé Đồng Hồ Cát",
    title: "Tay đua tốc độ",
    moodQuote: "Nhanh tay tinh mắt, không lo hết giờ!",
    unlockHint: "Hoàn thành 1 trận Đấu trường Tốc độ",
    accent: "#d97706",
    bg: "#fffbeb"
  },
  {
    id: "scroll-cat",
    name: "Mèo Cuộn Sử",
    title: "Siêu trí nhớ",
    moodQuote: "Meo~ Ghi nhớ mốc năm thật dễ!",
    unlockHint: "Đạt từ 600 điểm ở Ghép Đôi Sử Ký",
    accent: "#7c3aed",
    bg: "#f5f3ff"
  },
  {
    id: "bamboo-panda",
    name: "Bé Tre Xanh",
    title: "Chuỗi lửa combo",
    moodQuote: "Chuỗi combo cháy rực luôn!",
    unlockHint: "Đạt chuỗi Combo từ ×3 trở lên",
    accent: "#059669",
    bg: "#ecfdf5"
  },
  {
    id: "drum-buddy",
    name: "Trống Đồng Nhí",
    title: "Bứt phá Cấp 2",
    moodQuote: "Tùng tùng! Lên Cấp 2 rồi kìa!",
    unlockHint: "Mở khóa Cấp 2 ở bất kỳ trò chơi nào",
    accent: "#b45309",
    bg: "#fef3c7"
  },
  {
    id: "hat-scholar",
    name: "Bé Nón Lá",
    title: "Sĩ tử dòng thời gian",
    moodQuote: "Sắp xếp thời gian chuẩn không cần chỉnh!",
    unlockHint: "Đạt ≥ 4 mốc chuẩn ở Dòng Chảy Thời Gian",
    accent: "#0284c7",
    bg: "#f0f9ff"
  },
  {
    id: "lantern-glow",
    name: "Đèn Lồng Hội An",
    title: "Nhà thám hiểm",
    moodQuote: "Lung linh khắp cả 3 đấu trường!",
    unlockHint: "Trải nghiệm đủ cả 3 chế độ trò chơi",
    accent: "#ea580c",
    bg: "#fff7ed"
  },
  {
    id: "star-trophy",
    name: "Cúp Sao Lấp Lánh",
    title: "Kỷ lục nghìn điểm",
    moodQuote: "Siêu đỉnh! Vượt mốc 1.000 điểm!",
    unlockHint: "Đạt từ 1.000 điểm trong 1 trận bất kỳ",
    accent: "#ca8a04",
    bg: "#fefce8"
  },
  {
    id: "dragon-baby",
    name: "Rồng Con Thời Lý",
    title: "Bậc thầy Cấp 3",
    moodQuote: "Khí chất Cấp 3 Trạng Nguyên đây rồi!",
    unlockHint: "Mở khóa Cấp 3 ở bất kỳ trò chơi nào",
    accent: "#0f766e",
    bg: "#f0fdfa"
  },
  {
    id: "turtle-sage",
    name: "Cụ Rùa Hồ Gươm Nhí",
    title: "Học giả thông thái",
    moodQuote: "Bình tĩnh, thông thái, bách chiến bách thắng!",
    unlockHint: "Ghi từ 600 điểm ở Cấp 3 Trạng Nguyên",
    accent: "#15803d",
    bg: "#f0fdf4"
  },
  {
    id: "trang-nguyen",
    name: "Trạng Nguyên Mũ Cánh Chuồn",
    title: "Danh hiệu tối thượng",
    moodQuote: "Vinh quy bái tổ, bậc thầy Sử Ký!",
    unlockHint: "Tích lũy tổng 5.000 điểm trò chơi",
    accent: "#be123c",
    bg: "#fff1f2"
  }
];

export function getStickerMeta(id) {
  return STICKER_CATALOG.find((item) => item.id === id) || STICKER_CATALOG[0];
}

function KawaiiFace({ x = 60, y = 64, scale = 1, eyeColor = "#1e293b", happy = false, glasses = false }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* Rosy cheeks */}
      <ellipse cx="-16" cy="5" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.48" />
      <ellipse cx="16" cy="5" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.48" />
      {/* Eyes */}
      {happy ? (
        <>
          <path d="M-14 -1 Q-10 -7 -6 -1" fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
          <path d="M6 -1 Q10 -7 14 -1" fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="-10" cy="-1" r="4.2" fill={eyeColor} />
          <circle cx="-11.4" cy="-2.4" r="1.5" fill="#fff" />
          <circle cx="-8.6" cy="0.4" r="0.8" fill="#fff" />
          <circle cx="10" cy="-1" r="4.2" fill={eyeColor} />
          <circle cx="8.6" cy="-2.4" r="1.5" fill="#fff" />
          <circle cx="11.4" cy="0.4" r="0.8" fill="#fff" />
        </>
      )}
      {glasses && (
        <>
          <circle cx="-10" cy="-1" r="8" fill="rgba(255,255,255,0.22)" stroke="#92400e" strokeWidth="2.1" />
          <circle cx="10" cy="-1" r="8" fill="rgba(255,255,255,0.22)" stroke="#92400e" strokeWidth="2.1" />
          <path d="M-2 -1 H2" stroke="#92400e" strokeWidth="2.1" strokeLinecap="round" />
        </>
      )}
      {/* Smile */}
      <path d="M-5 5.5 Q0 10.5 5 5.5" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function Sparkles({ color = "#fbbf24" }) {
  return (
    <g>
      <path d="M23 26 L25 31 L30 33 L25 35 L23 40 L21 35 L16 33 L21 31 Z" fill={color} />
      <path d="M97 24 L98.5 27.5 L102 29 L98.5 30.5 L97 34 L95.5 30.5 L92 29 L95.5 27.5 Z" fill="#f472b6" />
      <circle cx="94" cy="86" r="2.6" fill="#60a5fa" />
      <circle cx="26" cy="82" r="2.4" fill="#34d399" />
    </g>
  );
}

function StickerArtwork({ id }) {
  switch (id) {
    case "lotus-bun":
      return (
        <g>
          <Sparkles color="#f472b6" />
          {/* Lotus pad */}
          <ellipse cx="60" cy="89" rx="34" ry="10" fill="#34d399" stroke="#047857" strokeWidth="2.4" />
          {/* Back petals */}
          <ellipse cx="36" cy="67" rx="13" ry="22" transform="rotate(-32 36 67)" fill="#f9a8d4" stroke="#be185d" strokeWidth="2.2" />
          <ellipse cx="84" cy="67" rx="13" ry="22" transform="rotate(32 84 67)" fill="#f9a8d4" stroke="#be185d" strokeWidth="2.2" />
          <ellipse cx="60" cy="48" rx="14" ry="20" fill="#fbcfe8" stroke="#be185d" strokeWidth="2.2" />
          {/* Main round lotus bud body */}
          <ellipse cx="60" cy="65" rx="26" ry="23" fill="#ffe4ef" stroke="#db2777" strokeWidth="2.4" />
          <ellipse cx="44" cy="70" rx="11" ry="16" transform="rotate(-18 44 70)" fill="#f472b6" opacity="0.3" />
          <ellipse cx="76" cy="70" rx="11" ry="16" transform="rotate(18 76 70)" fill="#f472b6" opacity="0.3" />
          {/* Mini golden stamen crown */}
          <circle cx="60" cy="41" r="4" fill="#fbbf24" />
          <KawaiiFace x={60} y={66} scale={1.04} eyeColor="#831843" happy />
        </g>
      );

    case "hourglass-star":
      return (
        <g>
          <Sparkles color="#f59e0b" />
          {/* Wooden caps */}
          <rect x="34" y="25" width="52" height="10" rx="5" fill="#d97706" stroke="#78350f" strokeWidth="2.4" />
          <rect x="34" y="85" width="52" height="10" rx="5" fill="#d97706" stroke="#78350f" strokeWidth="2.4" />
          {/* Glass bulbs */}
          <path d="M40 35 Q40 58 60 60 Q80 58 80 35 Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2.4" />
          <path d="M40 85 Q40 62 60 60 Q80 62 80 85 Z" fill="#fde68a" stroke="#b45309" strokeWidth="2.4" />
          {/* Golden sand */}
          <path d="M46 43 Q60 47 74 43 Q72 56 60 58 Q48 56 46 43 Z" fill="#f59e0b" />
          <line x1="60" y1="58" x2="60" y2="75" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="2 3" />
          <path d="M44 83 Q60 70 76 83 Z" fill="#f59e0b" />
          {/* Gloss */}
          <path d="M46 39 Q46 49 51 52" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          <KawaiiFace x={60} y={76} scale={0.78} eyeColor="#78350f" />
          {/* Cute crown star */}
          <path d="M60 15 L62.5 21 L69 21.5 L64 25.5 L65.5 32 L60 28.5 L54.5 32 L56 25.5 L51 21.5 L57.5 21 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.6" />
        </g>
      );

    case "scroll-cat":
      return (
        <g>
          <Sparkles color="#a78bfa" />
          {/* Cat ears */}
          <polygon points="36,46 41,24 55,39" fill="#f5f3ff" stroke="#6d28d9" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="84,46 79,24 65,39" fill="#f5f3ff" stroke="#6d28d9" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="41,42 43,30 51,38" fill="#fbcfe8" />
          <polygon points="79,42 77,30 69,38" fill="#fbcfe8" />
          {/* Chubby cat head */}
          <ellipse cx="60" cy="58" rx="28" ry="23" fill="#ffffff" stroke="#6d28d9" strokeWidth="2.4" />
          {/* Forehead tabby stripes */}
          <path d="M53 38 L55 44 M60 36 L60 43 M67 38 L65 44" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
          {/* Whiskers */}
          <path d="M29 58 L38 59 M29 64 L38 63 M91 58 L82 59 M91 64 L82 63" stroke="#6d28d9" strokeWidth="1.8" strokeLinecap="round" />
          <KawaiiFace x={60} y={59} scale={0.96} eyeColor="#4c1d95" />
          {/* Ancient bamboo scroll */}
          <rect x="33" y="75" width="54" height="19" rx="5" fill="#fde68a" stroke="#b45309" strokeWidth="2.4" />
          <rect x="27" y="73" width="8" height="23" rx="3" fill="#b45309" />
          <rect x="85" y="73" width="8" height="23" rx="3" fill="#b45309" />
          <path d="M44 82 H76 M44 87 H68" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
          {/* Little paws holding scroll */}
          <ellipse cx="44" cy="75" rx="6" ry="5" fill="#fff" stroke="#6d28d9" strokeWidth="2" />
          <ellipse cx="76" cy="75" rx="6" ry="5" fill="#fff" stroke="#6d28d9" strokeWidth="2" />
        </g>
      );

    case "bamboo-panda":
      return (
        <g>
          <Sparkles color="#34d399" />
          {/* Cute ears */}
          <circle cx="38" cy="36" r="10" fill="#1f2937" />
          <circle cx="82" cy="36" r="10" fill="#1f2937" />
          {/* Head */}
          <ellipse cx="60" cy="58" rx="28" ry="25" fill="#ffffff" stroke="#065f46" strokeWidth="2.4" />
          {/* Panda eye patches */}
          <ellipse cx="48" cy="56" rx="8.5" ry="7.2" transform="rotate(-14 48 56)" fill="#1f2937" />
          <ellipse cx="72" cy="56" rx="8.5" ry="7.2" transform="rotate(14 72 56)" fill="#1f2937" />
          <circle cx="49" cy="55" r="3" fill="#fff" />
          <circle cx="71" cy="55" r="3" fill="#fff" />
          <circle cx="50" cy="55" r="1.4" fill="#111827" />
          <circle cx="70" cy="55" r="1.4" fill="#111827" />
          <ellipse cx="40" cy="66" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.55" />
          <ellipse cx="80" cy="66" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.55" />
          <path d="M56 64 Q60 69 64 64" fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
          {/* Bamboo leaf headband */}
          <path d="M60 33 Q49 20 39 27 Q49 34 60 33 Z" fill="#10b981" stroke="#047857" strokeWidth="2" />
          <path d="M60 33 Q72 20 82 27 Q71 34 60 33 Z" fill="#34d399" stroke="#047857" strokeWidth="2" />
          {/* Green bamboo stalk */}
          <rect x="30" y="79" width="60" height="11" rx="5" fill="#10b981" stroke="#047857" strokeWidth="2.2" />
          <line x1="50" y1="79" x2="50" y2="90" stroke="#047857" strokeWidth="2" />
          <line x1="70" y1="79" x2="70" y2="90" stroke="#047857" strokeWidth="2" />
        </g>
      );

    case "drum-buddy":
      return (
        <g>
          <Sparkles color="#fbbf24" />
          {/* Dong Son Drum Face */}
          <circle cx="60" cy="60" r="33" fill="#f59e0b" stroke="#78350f" strokeWidth="2.6" />
          <circle cx="60" cy="60" r="27" fill="#fef3c7" stroke="#b45309" strokeWidth="2" strokeDasharray="4 3" />
          {/* Sun rays */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="60"
              y1="60"
              x2={60 + Math.cos((deg * Math.PI) / 180) * 24}
              y2={60 + Math.sin((deg * Math.PI) / 180) * 24}
              stroke="#fbbf24"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
          ))}
          <circle cx="60" cy="60" r="18" fill="#fde047" stroke="#b45309" strokeWidth="2" />
          <KawaiiFace x={60} y={60} scale={0.86} eyeColor="#78350f" happy />
          {/* Tiny wooden drumsticks */}
          <path d="M25 84 L42 74" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
          <circle cx="43" cy="73" r="4" fill="#ef4444" />
          <path d="M95 84 L78 74" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
          <circle cx="77" cy="73" r="4" fill="#ef4444" />
        </g>
      );

    case "hat-scholar":
      return (
        <g>
          <Sparkles color="#38bdf8" />
          {/* Cute round face */}
          <circle cx="60" cy="68" r="22" fill="#ffe4c4" stroke="#92400e" strokeWidth="2.2" />
          {/* Blue Ao Dai collar */}
          <path d="M40 86 Q60 99 80 86 L83 96 Q60 102 37 96 Z" fill="#0284c7" stroke="#075985" strokeWidth="2.2" />
          {/* Iconic Vietnamese Nón Lá hat */}
          <polygon points="18,62 60,22 102,62" fill="#fde68a" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
          <ellipse cx="60" cy="62" rx="42" ry="7" fill="#fcd34d" stroke="#b45309" strokeWidth="2.2" />
          {/* Bamboo rings on hat */}
          <path d="M32 50 Q60 56 88 50" fill="none" stroke="#d97706" strokeWidth="1.6" />
          <path d="M42 40 Q60 45 78 40" fill="none" stroke="#d97706" strokeWidth="1.6" />
          {/* Silk ribbon */}
          <path d="M38 66 Q45 84 60 88 Q75 84 82 66" fill="none" stroke="#ec4899" strokeWidth="2.4" strokeLinecap="round" />
          <KawaiiFace x={60} y={71} scale={0.92} eyeColor="#1e293b" />
        </g>
      );

    case "lantern-glow":
      return (
        <g>
          <Sparkles color="#fb923c" />
          {/* Hanging cord */}
          <line x1="60" y1="15" x2="60" y2="27" stroke="#9a3412" strokeWidth="3" />
          <rect x="47" y="25" width="26" height="8" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
          <rect x="47" y="81" width="26" height="8" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
          {/* Gold tassel */}
          <path d="M60 89 L55 103 M60 89 L60 105 M60 89 L65 103" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
          {/* Glowing Hoi An lantern body */}
          <ellipse cx="60" cy="57" rx="30" ry="25" fill="#fb7185" stroke="#9f1239" strokeWidth="2.4" />
          <ellipse cx="60" cy="57" rx="20" ry="25" fill="#f43f5e" opacity="0.55" />
          <ellipse cx="60" cy="57" rx="10" ry="25" fill="#fef08a" opacity="0.35" />
          {/* Ribs */}
          <path d="M40 38 Q30 57 40 76 M80 38 Q90 57 80 76" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
          <KawaiiFace x={60} y={58} scale={0.95} eyeColor="#4c0519" happy />
        </g>
      );

    case "star-trophy":
      return (
        <g>
          <Sparkles color="#eab308" />
          {/* Trophy handles */}
          <path d="M35 42 Q20 42 23 57 Q26 67 39 66" fill="none" stroke="#f59e0b" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M85 42 Q100 42 97 57 Q94 67 81 66" fill="none" stroke="#f59e0b" strokeWidth="5.5" strokeLinecap="round" />
          {/* Trophy cup */}
          <path d="M34 32 H86 L80 65 Q76 80 60 80 Q44 80 40 65 Z" fill="#fde047" stroke="#a16207" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="54" y="79" width="12" height="10" fill="#f59e0b" stroke="#a16207" strokeWidth="2" />
          <rect x="42" y="88" width="36" height="10" rx="4" fill="#b45309" stroke="#78350f" strokeWidth="2.2" />
          {/* Star emblem */}
          <path d="M60 36 L63 43 L70 43.5 L64.5 48 L66 55 L60 51.5 L54 55 L55.5 48 L50 43.5 L57 43 Z" fill="#fffbeb" stroke="#d97706" strokeWidth="1.4" />
          <KawaiiFace x={60} y={64} scale={0.86} eyeColor="#713f12" happy />
        </g>
      );

    case "dragon-baby":
      return (
        <g>
          <Sparkles color="#2dd4bf" />
          {/* Golden horns & mane */}
          <path d="M40 40 Q32 23 44 26 Q47 32 47 39" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
          <path d="M80 40 Q88 23 76 26 Q73 32 73 39" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
          {/* Little wings / flames */}
          <path d="M27 65 Q18 52 33 52 Q31 60 35 66 Z" fill="#5eead4" stroke="#0f766e" strokeWidth="2" />
          <path d="M93 65 Q102 52 87 52 Q89 60 85 66 Z" fill="#5eead4" stroke="#0f766e" strokeWidth="2" />
          {/* Chubby emerald dragon head */}
          <ellipse cx="60" cy="60" rx="28" ry="25" fill="#14b8a6" stroke="#115e59" strokeWidth="2.5" />
          {/* Soft cream belly/muzzle */}
          <ellipse cx="60" cy="70" rx="18" ry="12" fill="#ccfbf1" />
          {/* Crest */}
          <polygon points="52,37 60,22 68,37" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
          {/* Little pearl floating above */}
          <circle cx="60" cy="18" r="4" fill="#fde047" stroke="#ea580c" strokeWidth="1.4" />
          <KawaiiFace x={60} y={59} scale={0.95} eyeColor="#042f2e" />
        </g>
      );

    case "turtle-sage":
      return (
        <g>
          <Sparkles color="#4ade80" />
          {/* Shell */}
          <path d="M28 74 Q28 36 60 36 Q92 36 92 74 Z" fill="#15803d" stroke="#14532d" strokeWidth="2.5" />
          {/* Golden shell pattern */}
          <polygon points="60,44 72,53 67,67 53,67 48,53" fill="#86efac" stroke="#166534" strokeWidth="2" opacity="0.88" />
          {/* Rim */}
          <ellipse cx="60" cy="74" rx="34" ry="8" fill="#fef08a" stroke="#14532d" strokeWidth="2.4" />
          {/* Tiny legs */}
          <ellipse cx="36" cy="84" rx="8" ry="6" fill="#4ade80" stroke="#14532d" strokeWidth="2" />
          <ellipse cx="84" cy="84" rx="8" ry="6" fill="#4ade80" stroke="#14532d" strokeWidth="2" />
          {/* Cute turtle head */}
          <circle cx="60" cy="64" r="18" fill="#86efac" stroke="#14532d" strokeWidth="2.3" />
          <KawaiiFace x={60} y={64} scale={0.78} eyeColor="#14532d" glasses />
        </g>
      );

    case "trang-nguyen":
      return (
        <g>
          <Sparkles color="#fbbf24" />
          {/* Scholar winged hat (Mũ cánh chuồn) */}
          <rect x="14" y="45" width="92" height="9" rx="4.5" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <circle cx="15" cy="49.5" r="4" fill="#fbbf24" />
          <circle cx="105" cy="49.5" r="4" fill="#fbbf24" />
          <path d="M35 46 L40 24 H80 L85 46 Z" fill="#1e3a8a" stroke="#0f172a" strokeWidth="2.3" strokeLinejoin="round" />
          <rect x="37" y="40" width="46" height="7" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="1.8" />
          <circle cx="60" cy="32" r="5" fill="#ef4444" stroke="#fbbf24" strokeWidth="1.8" />
          {/* Chibi scholar face */}
          <circle cx="60" cy="67" r="21" fill="#ffe4c4" stroke="#9a3412" strokeWidth="2.2" />
          {/* Red royal robe */}
          <path d="M37 86 Q60 100 83 86 L86 98 H34 Z" fill="#e11d48" stroke="#881337" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M51 86 L60 95 L69 86" fill="none" stroke="#fde047" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <KawaiiFace x={60} y={67} scale={0.9} eyeColor="#1e293b" happy />
        </g>
      );

    case "lac-bird":
    default:
      return (
        <g>
          <Sparkles color="#fbbf24" />
          {/* Open mini book below */}
          <path d="M24 81 Q42 74 60 83 Q78 74 96 81 L92 94 Q75 87 60 95 Q45 87 28 94 Z" fill="#fffbeb" stroke="#1e3a8a" strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="60" y1="83" x2="60" y2="95" stroke="#1e3a8a" strokeWidth="2" />
          {/* Cute navy & gold Chim Lạc wings */}
          <path d="M38 62 Q16 38 30 33 Q40 42 46 53 Z" fill="#1e3a8a" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M82 62 Q104 38 90 33 Q80 42 74 53 Z" fill="#1e3a8a" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M33 48 Q24 41 31 39" fill="none" stroke="#fbbf24" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M87 48 Q96 41 89 39" fill="none" stroke="#fbbf24" strokeWidth="2.6" strokeLinecap="round" />
          {/* Chubby round bird body */}
          <ellipse cx="60" cy="58" rx="24" ry="23" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.4" />
          {/* Cream chest */}
          <ellipse cx="60" cy="68" rx="16" ry="12" fill="#eff6ff" />
          {/* Golden crest */}
          <path d="M56 36 Q52 24 61 28 Q64 21 69 29 Q66 34 64 36 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Cute beak */}
          <polygon points="55,61 65,61 60,69" fill="#fbbf24" stroke="#b45309" strokeWidth="1.8" strokeLinejoin="round" />
          <KawaiiFace x={60} y={55} scale={0.92} eyeColor="#0f172a" />
        </g>
      );
  }
}

export default function GameSticker({
  id = "lac-bird",
  size = 64,
  locked = false,
  animated = false,
  className = ""
}) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  const meta = getStickerMeta(id);
  const filterId = `sticker-shadow-${uid}`;

  return (
    <span
      className={`game-sticker${animated ? " is-animated" : ""}${locked ? " is-locked" : ""}${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size }}
      aria-label={locked ? `Sticker ${meta.name} (chưa mở khóa)` : `Sticker ${meta.name}`}
    >
      <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-hidden="true">
        <defs>
          <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#1e293b" floodOpacity="0.16" />
          </filter>
        </defs>
        {/* Die-cut white sticker backing */}
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="#ffffff"
          stroke={locked ? "#e2e8f0" : "#f1f5f9"}
          strokeWidth="2"
          filter={`url(#${filterId})`}
        />
        {/* Soft pastel inner disc */}
        <circle cx="60" cy="60" r="45" fill={locked ? "#f1f5f9" : meta.bg} />
        <StickerArtwork id={meta.id} />
      </svg>
    </span>
  );
}
