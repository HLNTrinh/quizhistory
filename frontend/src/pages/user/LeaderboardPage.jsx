import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, Award, BarChart3, BookOpen, ChevronLeft, ChevronRight,
  Crown, LogOut, Medal, Search, ShieldCheck, Sparkles, TrendingUp, Trophy
} from "lucide-react";
import BrandMark from "../../components/BrandMark.jsx";
import Trophy3D from "../../components/Trophy3D.jsx";
import UserAvatar from "../../components/UserAvatar.jsx";
import { api } from "../../lib/api.js";
import "./StudyHomePage.css";
import "./LeaderboardPage.css";

function getShortName(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  return `${parts[0][0]}. ${parts.slice(-2).join(" ")}`;
}

function formatScore(score) {
  return Number(score || 0).toLocaleString("vi-VN");
}

function getRankTitle(rank) {
  if (rank === 1) return "Quán quân Sử học";
  if (rank === 2) return "Á quân Sử học";
  return "Quý quân Sử học";
}

function getBadgeTitle(rank) {
  if (rank === 1) return "Huy hiệu Quán quân";
  if (rank === 2) return "Huy hiệu Á quân";
  return "Huy hiệu Quý quân";
}

export default function LeaderboardPage({ user, onLogout, onNavigate }) {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chartMode, setChartMode] = useState("bars");
  const [hoveredStudentId, setHoveredStudentId] = useState(null);
  const currentUserId = user._id || user.id;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page) });
      if (search.trim()) params.set("search", search.trim());
      api(`/leaderboard?${params}`, { signal: controller.signal })
        .then(setData)
        .catch((loadError) => {
          if (loadError.name !== "AbortError") setError(loadError.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, search]);

  const podium = useMemo(() => {
    const rankings = data?.podium || [];
    return [rankings[1], rankings[0], rankings[2]].filter(Boolean);
  }, [data]);

  const chartEntries = useMemo(() => {
    if (data?.chartTop?.length) return data.chartTop;
    return (data?.entries || []).slice(0, 8);
  }, [data]);

  const maxChartScore = useMemo(
    () => Math.max(1, ...chartEntries.map((item) => Number(item.totalScore) || 0)),
    [chartEntries]
  );

  const inspectedStudent = useMemo(() => {
    if (!chartEntries.length) return null;
    return chartEntries.find((item) => item.userId === hoveredStudentId) || chartEntries[0];
  }, [chartEntries, hoveredStudentId]);

  const compareStats = useMemo(() => {
    const topScore = Number(chartEntries[0]?.totalScore || 0);
    const thirdScore = Number(chartEntries[2]?.totalScore || 0);
    const avgTopScore = chartEntries.length
      ? Math.round(chartEntries.reduce((sum, item) => sum + (Number(item.totalScore) || 0), 0) / chartEntries.length)
      : 0;
    const ownScore = Number(data?.currentUser?.totalScore || 0);
    const scaleMax = Math.max(1, topScore, avgTopScore, ownScore);
    return {
      topScore,
      thirdScore,
      avgTopScore,
      ownScore,
      scaleMax,
      gapToTop3: Math.max(0, thirdScore - ownScore),
      gapToFirst: Math.max(0, topScore - ownScore)
    };
  }, [chartEntries, data]);

  const pageCount = Math.max(1, data?.totalPages || 1);
  const currentRank = data?.currentUser?.rank;
  const currentUserOnPage = data?.entries?.some(
    (entry) => entry.userId === (data.currentUser?.userId || currentUserId)
  );

  return (
    <main className="study-shell leaderboard-shell">
      <header className="study-topbar">
        <a className="study-brand" href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }} aria-label="Sử Ký, trang chủ">
          <BrandMark small />
          <span>Sử Ký<small>ÔN TẬP LỊCH SỬ VIỆT NAM</small></span>
        </a>
        <nav className="study-nav" aria-label="Điều hướng trang">
          <a href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}>Hành trình</a>
          <a href="/packages" onClick={(event) => { event.preventDefault(); onNavigate("/packages"); }}>Khám phá</a>
          <a href="/materials" onClick={(event) => { event.preventDefault(); onNavigate("/materials"); }}>Tài liệu</a>
          <a href="/game" onClick={(event) => { event.preventDefault(); onNavigate("/game"); }}>Trò chơi</a>
          <a className="study-nav-active" href="/leaderboard" onClick={(event) => { event.preventDefault(); onNavigate("/leaderboard"); }}><Trophy size={13} /> Bảng xếp hạng</a>
          <a href="/profile" onClick={(event) => { event.preventDefault(); onNavigate("/profile"); }}>Hồ sơ</a>
        </nav>
        <div className="study-user">
          <div className="study-profile">
            <UserAvatar name={user.name} avatar={user.avatar} className="study-avatar" initialsMode="pair" />
            <span className="study-profile-copy"><strong>{user.name}</strong><small>Hồ sơ học tập</small></span>
          </div>
          <button onClick={onLogout}><LogOut size={14} /><span>Đăng xuất</span></button>
        </div>
      </header>

      {error && <div className="study-error" role="alert">{error}<button onClick={() => setError("")}>Đóng</button></div>}
      <div className="leaderboard-page">
        <section className="leaderboard-hero">
          <div className="leaderboard-hero-copy">
            <span className="leaderboard-kicker"><Sparkles size={11} /> THÀNH TÍCH HỌC TẬP</span>
            <h1>Bảng xếp hạng Sử học</h1>
            <p>Vinh danh những người kiên trì giải mã lịch sử hào hùng, tích lũy điểm kinh nghiệm và chinh phục các chiến dịch vì dân tộc.</p>
          </div>
          <div className="leaderboard-hero-right">
            <div className="leaderboard-hero-visual" title="Di chuột để xoay cúp 3D">
              <Trophy3D variant="gold" size="lg" interactive label="Cúp Quán quân Sử học 3D" plateText="SỬ KÝ" />
            </div>
            <aside className="leaderboard-position">
              <span className="position-icon"><Medal size={18} /></span>
              <span>
                <small>VỊ TRÍ CỦA BẠN</small>
                <strong>{currentRank ? `Hạng #${currentRank}` : "Chưa xếp hạng"}</strong>
                <em>{currentRank ? `Đang đứng thứ ${currentRank} · ${formatScore(data?.currentUser?.totalScore)} điểm` : "Hoàn thành bài ôn tập để ghi tên lên bảng."}</em>
              </span>
            </aside>
          </div>
        </section>

        <section className="leaderboard-podium-section">
          <div className="leaderboard-section-heading">
            <span><Award size={16} /> Bục vinh danh Tam Kiệt</span>
            <small>Top 3 thành tích dẫn đầu điểm số mùa hiện tại</small>
          </div>
          {podium.length ? (
            <div className="leaderboard-podium">
              {podium.map((entry) => {
                const variant = entry.rank === 1 ? "gold" : entry.rank === 2 ? "silver" : "bronze";
                return (
                  <article className={`podium-card podium-rank-${entry.rank}`} key={entry.userId}>
                    <span className="podium-rank-label">
                      {entry.rank === 1 ? <Crown size={11} /> : <Medal size={11} />}
                      Hạng {entry.rank} · {getRankTitle(entry.rank)}
                    </span>
                    <div className="podium-trophy-wrap">
                      <Trophy3D
                        variant={variant}
                        size="sm"
                        interactive={false}
                        label={`Cúp hạng ${entry.rank}`}
                        plateText={`#${entry.rank}`}
                      />
                    </div>
                    <strong className="podium-name">{entry.name}</strong>
                    <small className="podium-school">Học viên Sử Ký</small>
                    <span className="podium-score">{formatScore(entry.totalScore)} <small>điểm</small></span>
                    <span className="podium-stats">Hoàn thành {entry.completedPackages} gói · {entry.completedSets} bộ</span>
                    <span className="podium-badge">
                      {entry.rank === 1 ? <Crown size={10} /> : <Trophy size={10} />}
                      {getBadgeTitle(entry.rank)}
                    </span>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="leaderboard-podium-empty">
              <Trophy size={18} /> Bảng xếp hạng sẽ xuất hiện khi có học viên hoàn thành bài ôn tập.
            </div>
          )}
        </section>

        {chartEntries.length > 0 && (
          <section className="leaderboard-chart-card" aria-label="Biểu đồ điểm số học viên">
            <div className="leaderboard-chart-head">
              <div>
                <span className="chart-eyebrow"><BarChart3 size={13} /> THỐNG KÊ TRỰC QUAN</span>
                <h2>Biểu đồ điểm số Sử học</h2>
                <p>So sánh điểm tích lũy và tiến độ chinh phục của nhóm dẫn đầu.</p>
              </div>
              <div className="chart-mode-tabs" role="tablist" aria-label="Chế độ biểu đồ">
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === "bars"}
                  className={chartMode === "bars" ? "chart-tab active" : "chart-tab"}
                  onClick={() => setChartMode("bars")}
                >
                  <BarChart3 size={13} /> Top 8 điểm cao
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === "compare"}
                  className={chartMode === "compare" ? "chart-tab active" : "chart-tab"}
                  onClick={() => setChartMode("compare")}
                >
                  <TrendingUp size={13} /> So sánh với bạn
                </button>
              </div>
            </div>

            {chartMode === "bars" ? (
              <div className="chart-bars-body">
                {inspectedStudent && (
                  <div className="chart-inspector">
                    <span className={`chart-inspector-rank rank-${inspectedStudent.rank <= 3 ? inspectedStudent.rank : "other"}`}>
                      #{inspectedStudent.rank}
                    </span>
                    <div className="chart-inspector-copy">
                      <strong>{inspectedStudent.name}</strong>
                      <small>
                        {formatScore(inspectedStudent.totalScore)} điểm · {inspectedStudent.completedSets} bộ · {inspectedStudent.completedPackages} gói · {inspectedStudent.attempts} lượt làm bài
                      </small>
                    </div>
                  </div>
                )}

                <div className="chart-canvas">
                  <div className="chart-grid-lines" aria-hidden="true">
                    <span><i>{formatScore(maxChartScore)}</i></span>
                    <span><i>{formatScore(Math.round(maxChartScore * 0.5))}</i></span>
                    <span><i>0</i></span>
                  </div>
                  <div className="chart-columns">
                    {chartEntries.map((entry) => {
                      const score = Number(entry.totalScore) || 0;
                      const heightPercent = Math.max(8, Math.round((score / maxChartScore) * 100));
                      const isOwn = entry.userId === (data?.currentUser?.userId || currentUserId);
                      const isSelected = inspectedStudent?.userId === entry.userId;
                      const toneClass = isOwn
                        ? "bar-own"
                        : entry.rank === 1
                          ? "bar-gold"
                          : entry.rank === 2
                            ? "bar-silver"
                            : entry.rank === 3
                              ? "bar-bronze"
                              : "bar-violet";

                      return (
                        <button
                          type="button"
                          key={entry.userId}
                          className={`chart-col${isSelected ? " is-selected" : ""}`}
                          onMouseEnter={() => setHoveredStudentId(entry.userId)}
                          onFocus={() => setHoveredStudentId(entry.userId)}
                          onClick={() => setHoveredStudentId(entry.userId)}
                          aria-label={`Hạng ${entry.rank} ${entry.name}: ${score} điểm`}
                        >
                          <span className="chart-col-value">{formatScore(score)}</span>
                          <span className="chart-col-track">
                            <span className={`chart-col-bar ${toneClass}`} style={{ height: `${heightPercent}%` }} />
                          </span>
                          <span className="chart-col-rank">#{entry.rank}</span>
                          <span className="chart-col-name" title={entry.name}>{getShortName(entry.name)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="chart-compare-body">
                <div className="compare-row">
                  <div className="compare-label">
                    <strong>Điểm của bạn ({user.name})</strong>
                    <span>{formatScore(compareStats.ownScore)} điểm</span>
                  </div>
                  <div className="compare-track">
                    <i
                      className="compare-fill fill-own"
                      style={{ width: `${Math.max(4, Math.round((compareStats.ownScore / compareStats.scaleMax) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="compare-row">
                  <div className="compare-label">
                    <strong>Trung bình Top 8 Sử học</strong>
                    <span>{formatScore(compareStats.avgTopScore)} điểm</span>
                  </div>
                  <div className="compare-track">
                    <i
                      className="compare-fill fill-avg"
                      style={{ width: `${Math.max(4, Math.round((compareStats.avgTopScore / compareStats.scaleMax) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="compare-row">
                  <div className="compare-label">
                    <strong>Quán quân (#1 · {chartEntries[0]?.name})</strong>
                    <span>{formatScore(compareStats.topScore)} điểm</span>
                  </div>
                  <div className="compare-track">
                    <i
                      className="compare-fill fill-top"
                      style={{ width: `${Math.max(4, Math.round((compareStats.topScore / compareStats.scaleMax) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="compare-insight">
                  <Sparkles size={14} />
                  <span>
                    {compareStats.gapToFirst === 0
                      ? "Bạn đang dẫn đầu Bảng xếp hạng Sử học! Hãy giữ vững phong độ nhé."
                      : compareStats.gapToTop3 === 0
                        ? `Bạn đã góp mặt trong Top 3! Chỉ cần thêm ${formatScore(compareStats.gapToFirst)} điểm nữa để vươn lên vị trí Quán quân.`
                        : `Cần thêm ${formatScore(compareStats.gapToTop3)} điểm để bước vào Top 3 Tam Kiệt và ${formatScore(compareStats.gapToFirst)} điểm để chạm đỉnh Quán quân.`}
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="leaderboard-table-card">
          <div className="leaderboard-table-heading">
            <div>
              <h2>Toàn bộ bảng anh hùng</h2>
              <p>Đang hiển thị <strong>{data?.total || 0} học viên</strong> xuất sắc nhất toàn hệ thống.</p>
            </div>
            <label className="leaderboard-search">
              <Search size={14} />
              <input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Tìm kiếm theo tên..."
                aria-label="Tìm kiếm học viên"
              />
              <kbd>/</kbd>
            </label>
          </div>
          <div className="leaderboard-table-wrap">
            <table className="leaderboard-table">
              <thead>
                <tr>
                  <th>Thứ hạng</th>
                  <th>Danh Sĩ Sử Học</th>
                  <th>Trường / Tỉnh thành</th>
                  <th>Gói đã hoàn thành</th>
                  <th>Bộ đã hoàn thành</th>
                  <th>Tổng điểm</th>
                </tr>
              </thead>
              <tbody>
                {data?.entries?.map((entry) => {
                  const isOwn = entry.userId === (data.currentUser?.userId || currentUserId);
                  return (
                    <tr className={isOwn ? "leaderboard-own-row" : ""} key={entry.userId}>
                      <td><span className={`rank-number ${entry.rank <= 3 ? `rank-number-${entry.rank}` : ""}`}>#{entry.rank}</span></td>
                      <td>
                        <span className="leaderboard-person">
                          <UserAvatar
                            name={entry.name}
                            avatar={entry.avatar}
                            className={`leaderboard-avatar avatar-tone-${entry.rank % 5}`}
                            initialsMode="pair"
                          />
                          <span><strong>{entry.name}</strong>{isOwn && <small>Bạn · Đang học</small>}</span>
                        </span>
                      </td>
                      <td className="leaderboard-school-cell">Học viên Sử Ký</td>
                      <td>{entry.completedPackages} gói</td>
                      <td>{entry.completedSets} bộ</td>
                      <td className="leaderboard-score-cell">{formatScore(entry.totalScore)} điểm</td>
                    </tr>
                  );
                })}
                {!loading && !data?.entries?.length && (
                  <tr>
                    <td colSpan="6" className="leaderboard-no-results">
                      <Search size={18} /> Không tìm thấy học viên phù hợp.
                    </td>
                  </tr>
                )}
                {data?.currentUser && !currentUserOnPage && !search.trim() && (
                  <tr className="leaderboard-own-row leaderboard-own-detached">
                    <td><span className="rank-number">#{data.currentUser.rank}</span></td>
                    <td>
                      <span className="leaderboard-person">
                        <UserAvatar
                          name={user.name}
                          avatar={data.currentUser.avatar || user.avatar}
                          className="leaderboard-avatar avatar-own"
                          initialsMode="pair"
                        />
                        <span><strong>{user.name}</strong><small>Bạn · Đang học</small></span>
                      </span>
                    </td>
                    <td className="leaderboard-school-cell">Học viên Sử Ký</td>
                    <td>{data.currentUser.completedPackages} gói</td>
                    <td>{data.currentUser.completedSets} bộ</td>
                    <td className="leaderboard-score-cell">{formatScore(data.currentUser.totalScore)} điểm</td>
                  </tr>
                )}
              </tbody>
            </table>
            {loading && <div className="leaderboard-loading">Đang tải bảng xếp hạng...</div>}
          </div>
          <div className="leaderboard-table-footer">
            <span><ShieldCheck size={12} /> Điểm số được tính từ kết quả các bài ôn tập đã hoàn thành.</span>
            <div className="leaderboard-pagination">
              <span>Trang {data?.total ? page : 0} / {data?.totalPages || 0}</span>
              <button aria-label="Trang trước" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading}>
                <ChevronLeft size={14} />
              </button>
              <button className="pagination-current" aria-current="page">{page}</button>
              <button aria-label="Trang tiếp theo" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={page >= pageCount || loading}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </section>

        <section className="leaderboard-cta">
          <div>
            <span><Sparkles size={11} /> THỬ THÁCH MÙA NÀY</span>
            <h2>Sẵn sàng vươn tầm Đại tướng Sử học?</h2>
            <p>Hoàn thành các gói nhiệm vụ Sử học tiếp theo để ghi thêm thành tích của bạn.</p>
          </div>
          <button onClick={() => onNavigate("/packages")}><BookOpen size={13} /> Tiếp tục chinh phục <ArrowRight size={13} /></button>
        </section>

        <footer className="study-footer">
          <a className="footer-brand" href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}>Sử Ký</a>
          <span>© 2026 Sử Ký · Nền tảng học lịch sử Việt Nam tương tác.</span>
          <button onClick={() => onNavigate("/app")}><ArrowLeft size={11} /> Về hành trình</button>
        </footer>
      </div>
    </main>
  );
}
