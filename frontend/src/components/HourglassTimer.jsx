import { useId } from "react";
import { Hourglass, Pause, Play } from "lucide-react";
import "./HourglassTimer.css";

export function formatClock(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function HourglassTimer({
  totalSeconds,
  secondsLeft,
  isPaused,
  isFinished,
  flipKey = 0,
  onTogglePause,
  presets = [],
  activePresetId = "",
  onSelectPreset,
  canChangePreset = false
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const topClipId = `hg-top-${uid}`;
  const bottomClipId = `hg-bottom-${uid}`;
  const sandGradId = `hg-sand-${uid}`;
  const frameGradId = `hg-frame-${uid}`;

  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
  const percentLeft = Math.round(ratio * 100);
  const isFlowing = !isPaused && !isFinished && secondsLeft > 0;

  let urgencyState = "normal";
  let statusLabel = "Đang đếm ngược";
  if (secondsLeft <= 0) {
    urgencyState = "expired";
    statusLabel = "Hết giờ!";
  } else if (isPaused && !isFinished) {
    urgencyState = "paused";
    statusLabel = "Đang tạm dừng";
  } else if (secondsLeft <= 15) {
    urgencyState = "critical";
    statusLabel = "Khẩn trương!";
  } else if (ratio <= 0.3) {
    urgencyState = "warning";
    statusLabel = "Sắp hết giờ";
  }

  const topSandHeight = ratio * 29;
  const topSandY = 12 + (29 - topSandHeight);
  const bottomSandHeight = (1 - ratio) * 28;
  const bottomPileTop = 72 - bottomSandHeight;
  const conePeakY = Math.max(46, bottomPileTop - (isFlowing && bottomSandHeight > 1 ? 3.5 : 0));

  return (
    <div className={`hourglass-timer-card hg-state-${urgencyState}`} role="timer" aria-live="polite">
      <div className="hg-visual-box" aria-hidden="true">
        <div key={flipKey} className={`hg-svg-flipper${flipKey > 0 ? " hg-flipping" : ""}`}>
          <svg className="hg-svg" viewBox="0 0 64 84" fill="none">
            <defs>
              <clipPath id={topClipId}>
                <path d="M 14 12 H 50 C 50 24.5, 36.2 33.8, 33.4 41 H 30.6 C 27.8 33.8, 14 24.5, 14 12 Z" />
              </clipPath>
              <clipPath id={bottomClipId}>
                <path d="M 30.6 43 H 33.4 C 36.2 50.2, 50 59.5, 50 72 H 14 C 14 59.5, 27.8 50.2, 30.6 43 Z" />
              </clipPath>
              <linearGradient id={sandGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id={frameGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#4338ca" />
              </linearGradient>
            </defs>

            {/* Khung trụ hai bên */}
            <line x1="12" y1="10" x2="12" y2="74" stroke="#c7d2fe" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="52" y1="10" x2="52" y2="74" stroke="#c7d2fe" strokeWidth="2.4" strokeLinecap="round" />

            {/* Nền thủy tinh */}
            <path
              d="M 14 12 H 50 C 50 24.5, 36.2 33.8, 33.4 41 H 30.6 C 27.8 33.8, 14 24.5, 14 12 Z"
              fill="#ffffff"
              fillOpacity="0.82"
            />
            <path
              d="M 30.6 43 H 33.4 C 36.2 50.2, 50 59.5, 50 72 H 14 C 14 59.5, 27.8 50.2, 30.6 43 Z"
              fill="#ffffff"
              fillOpacity="0.82"
            />

            {/* Cát bầu trên */}
            <g clipPath={`url(#${topClipId})`}>
              <rect
                className="hg-sand-rect"
                x="12"
                y={topSandY}
                width="40"
                height={Math.max(0, topSandHeight + 1)}
                fill={`url(#${sandGradId})`}
              />
              {topSandHeight > 1.5 && (
                <ellipse
                  cx="32"
                  cy={topSandY}
                  rx="18"
                  ry="1.6"
                  fill="#fef3c7"
                  fillOpacity="0.85"
                />
              )}
            </g>

            {/* Cát bầu dưới */}
            <g clipPath={`url(#${bottomClipId})`}>
              {bottomSandHeight > 0.4 && (
                <>
                  <rect
                    className="hg-sand-rect"
                    x="12"
                    y={bottomPileTop}
                    width="40"
                    height={bottomSandHeight + 1.5}
                    fill={`url(#${sandGradId})`}
                  />
                  {conePeakY < bottomPileTop && (
                    <polygon
                      points={`22,${bottomPileTop + 0.5} 32,${conePeakY} 42,${bottomPileTop + 0.5}`}
                      fill="#fbbf24"
                    />
                  )}
                </>
              )}
            </g>

            {/* Dòng cát đang rơi */}
            {isFlowing && (
              <g>
                <line
                  className="hg-sand-stream"
                  x1="32"
                  y1="40.5"
                  x2="32"
                  y2={Math.max(43.5, bottomPileTop + 1)}
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle className="hg-grain hg-grain-1" cx="32" cy="43" r="1.2" fill="#fbbf24" />
                <circle className="hg-grain hg-grain-2" cx="31.5" cy="44" r="1.0" fill="#fde68a" />
                <circle className="hg-grain hg-grain-3" cx="32.5" cy="43.5" r="1.1" fill="#d97706" />
              </g>
            )}

            {/* Viền kính đồng hồ cát */}
            <path
              d="M 14 12 H 50 C 50 24.5, 36.2 33.8, 33.4 41 V 43 C 36.2 50.2, 50 59.5, 50 72 H 14 C 14 59.5, 27.8 50.2, 30.6 43 V 41 C 27.8 33.8, 14 24.5, 14 12 Z"
              stroke="#6366f1"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            {/* Ánh sáng phản chiếu trên kính */}
            <path d="M 18 15 C 18.5 22, 24 28, 28 34" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.7" />
            <path d="M 18 68 C 19 61, 24 55, 28 50" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.65" />

            {/* Nắp trên và đế dưới */}
            <rect x="8" y="6" width="48" height="6" rx="3" fill={`url(#${frameGradId})`} />
            <rect x="8" y="72" width="48" height="6" rx="3" fill={`url(#${frameGradId})`} />
          </svg>
        </div>
      </div>

      <div className="hg-info">
        <div className="hg-status-row">
          <span className="hg-status-pill">
            <Hourglass size={11} /> {statusLabel}
          </span>
          <span className="hg-percent-note">Còn {percentLeft}% thời gian</span>
        </div>

        <div className="hg-clock-row">
          <strong className="hg-clock-value">{formatClock(secondsLeft)}</strong>
          <span className="hg-clock-total">/ {formatClock(totalSeconds)}</span>
        </div>

        <div className="hg-progress-track" aria-hidden="true">
          <i style={{ width: `${percentLeft}%` }} />
        </div>
      </div>

      <div className="hg-controls">
        {onTogglePause && (
          <button
            type="button"
            className="hg-pause-btn"
            onClick={onTogglePause}
            disabled={isFinished || secondsLeft <= 0}
          >
            {isPaused ? <><Play size={12} /> Tiếp tục</> : <><Pause size={12} /> Tạm dừng</>}
          </button>
        )}

        {presets.length > 0 && (
          <div className="hg-presets" role="group" aria-label="Chọn nhịp độ đồng hồ cát">
            {presets.map((preset) => (
              <button
                type="button"
                key={preset.id}
                className={`hg-preset-chip${activePresetId === preset.id ? " is-active" : ""}`}
                onClick={() => onSelectPreset && onSelectPreset(preset)}
                disabled={!canChangePreset}
                title={canChangePreset ? `Đặt ${formatClock(preset.seconds)}` : "Chỉ đổi được nhịp độ trước khi chọn đáp án"}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
