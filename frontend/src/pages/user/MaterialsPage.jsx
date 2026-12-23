import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Calendar, CheckCircle2, Clock3, Compass,
  FileText, Layers, Lightbulb, LogOut, Map, Medal, RotateCcw, Search, Sparkles, Trophy, Users, X
} from "lucide-react";
import BrandMark from "../../components/BrandMark.jsx";
import UserAvatar from "../../components/UserAvatar.jsx";
import { api } from "../../lib/api.js";
import ReviewPage from "./ReviewPage.jsx";
import "./StudyHomePage.css";
import "./MaterialsPage.css";

function normalize(value = "") {
  return String(value)
    .toLocaleLowerCase("vi-VN")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getDifficultyLabel(difficulty) {
  const labels = { easy: "Cơ bản", medium: "Trung bình", hard: "Nâng cao" };
  return labels[difficulty] || "Trung bình";
}

export default function MaterialsPage({
  user,
  onLogout,
  onNavigate,
  materialSlug = null,
  initialTab = "library",
  initialMaterialSlug = ""
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [materials, setMaterials] = useState([]);
  const [counts, setCounts] = useState({ pendingMistakes: 0, totalFlashcards: 0 });
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("Tất cả thời kỳ");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  async function loadMaterials() {
    setLoading(true);
    setError("");
    try {
      const [matResult, mistakesResult, flashcardsResult] = await Promise.all([
        api("/materials"),
        api("/review/mistakes").catch(() => null),
        api("/review/flashcards").catch(() => null)
      ]);
      setMaterials(matResult);
      setCounts({
        pendingMistakes: mistakesResult?.summary?.pendingCount ?? 0,
        totalFlashcards: flashcardsResult?.total ?? 0
      });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  useEffect(() => {
    if (!materialSlug) {
      setSelectedMaterial(null);
      setDetailLoading(false);
      return undefined;
    }

    let active = true;
    setSelectedMaterial(null);
    setDetailLoading(true);
    setError("");
    api(`/materials/${encodeURIComponent(materialSlug)}`)
      .then((result) => {
        if (active) setSelectedMaterial(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => { active = false; };
  }, [materialSlug]);

  const periods = useMemo(
    () => [...new Set(materials.map((item) => item.period).filter(Boolean))],
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const normalizedQuery = normalize(query.trim());
    return materials.filter((item) => {
      const matchesPeriod = period === "Tất cả thời kỳ" || item.period === period;
      if (!matchesPeriod) return false;
      if (!normalizedQuery) return true;

      const searchable = normalize([
        item.title,
        item.period,
        item.summary,
        ...(item.timeline || []).flatMap((m) => [m.year, m.title, m.detail]),
        ...(item.keyFigures || []).flatMap((f) => [f.name, f.role, f.contribution])
      ].join(" "));
      return searchable.includes(normalizedQuery);
    });
  }, [materials, period, query]);

  const totalMilestones = materials.reduce((sum, item) => sum + (item.timelineCount || item.timeline?.length || 0), 0);
  const totalMinutes = materials.reduce((sum, item) => sum + (item.readMinutes || 0), 0);
  const detailView = Boolean(materialSlug);

  function openPackageQuiz(packageObj) {
    const id = packageObj?._id || packageObj;
    if (id) onNavigate(`/packages/${encodeURIComponent(id)}`);
  }

  return (
    <main className="study-shell materials-shell">
      <header className="study-topbar">
        <a
          className="study-brand"
          href="/app"
          onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}
          aria-label="Sử Ký, trang chủ"
        >
          <BrandMark small />
          <span>Sử Ký<small>ÔN TẬP LỊCH SỬ VIỆT NAM</small></span>
        </a>
        <nav className="study-nav" aria-label="Điều hướng trang">
          <a href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}><Map size={13} /> Hành trình</a>
          <a href="/packages" onClick={(event) => { event.preventDefault(); onNavigate("/packages"); }}><Compass size={13} /> Khám phá</a>
          <a className="study-nav-active" href="/materials" onClick={(event) => { event.preventDefault(); onNavigate("/materials"); }}><FileText size={13} /> Tài liệu</a>
          <a href="/game" onClick={(event) => { event.preventDefault(); onNavigate("/game"); }}>Trò chơi</a>
          <a href="/leaderboard" onClick={(event) => { event.preventDefault(); onNavigate("/leaderboard"); }}><Medal size={13} /> Bảng xếp hạng</a>
          <a href="/profile" onClick={(event) => { event.preventDefault(); onNavigate("/profile"); }}>Hồ sơ</a>
        </nav>
        <div className="study-user">
          <div className="study-profile">
            <UserAvatar name={user.name} avatar={user.avatar} className="study-avatar" />
            <span className="study-profile-copy"><strong>{user.name}</strong><small>Hồ sơ học tập</small></span>
          </div>
          <button onClick={onLogout}><LogOut size={14} /><span>Đăng xuất</span></button>
        </div>
      </header>

      {error && (
        <div className="study-error" role="alert">
          {error}
          <button onClick={() => setError("")}>Đóng</button>
        </div>
      )}

      {detailView ? (
        <div className="materials-page material-detail-page">
          {detailLoading ? (
            <div className="materials-loading">Đang tải tài liệu ôn tập...</div>
          ) : selectedMaterial ? (
            <>
              <div className="material-breadcrumb">
                <button type="button" onClick={() => onNavigate("/materials")}>
                  <ArrowLeft size={14} /> Tài liệu ôn tập
                </button>
                <span>/</span>
                <span>{selectedMaterial.period}</span>
                <span>/</span>
                <strong>{selectedMaterial.title}</strong>
              </div>

              <section className="material-hero-card">
                <div className="material-hero-copy">
                  <div className="material-badges">
                    <span className="material-period-badge"><Calendar size={12} /> {selectedMaterial.period}</span>
                    <span className="material-time-badge"><Clock3 size={12} /> ~{selectedMaterial.readMinutes} phút đọc</span>
                    <span className="material-diff-badge">{getDifficultyLabel(selectedMaterial.difficulty)}</span>
                  </div>
                  <h1>{selectedMaterial.title}</h1>
                  <p>{selectedMaterial.summary}</p>
                  <div className="material-hero-actions">
                    {selectedMaterial.package && (
                      <button
                        type="button"
                        className="material-primary-btn"
                        onClick={() => openPackageQuiz(selectedMaterial.package)}
                      >
                        Làm bài trắc nghiệm chuyên đề này <ArrowRight size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="material-secondary-btn"
                      onClick={() => onNavigate(`/materials/flashcards?material=${encodeURIComponent(selectedMaterial.slug)}`)}
                    >
                      <Layers size={15} /> Ôn Flashcards chuyên đề
                    </button>
                    <button
                      type="button"
                      className="material-secondary-btn"
                      onClick={() => onNavigate("/materials")}
                    >
                      <BookOpen size={15} /> Tất cả tài liệu
                    </button>
                  </div>
                </div>
                {selectedMaterial.coverImage && (
                  <div className="material-hero-media">
                    <img src={selectedMaterial.coverImage} alt={`Minh họa ${selectedMaterial.title}`} />
                  </div>
                )}
              </section>

              <div className="material-detail-layout">
                <div className="material-main-col">
                  {selectedMaterial.timeline?.length > 0 && (
                    <section className="material-panel" id="section-timeline">
                      <div className="material-panel-head">
                        <span className="material-panel-icon"><Calendar size={17} /></span>
                        <div>
                          <h2>Dòng thời gian trọng tâm</h2>
                          <p>Các mốc năm và sự kiện cốt lõi cần nhớ trước khi làm bài.</p>
                        </div>
                      </div>
                      <ol className="material-timeline">
                        {selectedMaterial.timeline.map((milestone, idx) => (
                          <li key={`${milestone.year}-${idx}`} className="timeline-item">
                            <span className="timeline-year">{milestone.year}</span>
                            <div className="timeline-body">
                              <h3>{milestone.title}</h3>
                              {milestone.detail && <p>{milestone.detail}</p>}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {selectedMaterial.sections?.length > 0 && (
                    <section className="material-panel">
                      <div className="material-panel-head">
                        <span className="material-panel-icon"><BookOpen size={17} /></span>
                        <div>
                          <h2>Nội dung ôn tập chi tiết</h2>
                          <p>Hệ thống hóa kiến thức theo từng chặng phát triển lịch sử.</p>
                        </div>
                      </div>
                      <div className="material-sections-list">
                        {selectedMaterial.sections.map((section, idx) => (
                          <article key={section.heading} id={`section-${idx}`} className="material-section-card">
                            <h3>{section.heading}</h3>
                            {section.content && <p className="material-section-intro">{section.content}</p>}
                            {section.bullets?.length > 0 && (
                              <ul className="material-bullets">
                                {section.bullets.map((bullet, bIdx) => (
                                  <li key={bIdx}><CheckCircle2 size={14} /> <span>{bullet}</span></li>
                                ))}
                              </ul>
                            )}
                          </article>
                        ))}
                      </div>
                    </section>
                  )}

                  {selectedMaterial.keyFigures?.length > 0 && (
                    <section className="material-panel" id="section-figures">
                      <div className="material-panel-head">
                        <span className="material-panel-icon"><Users size={17} /></span>
                        <div>
                          <h2>Nhân vật lịch sử tiêu biểu</h2>
                          <p>Những người gắn liền với các dấu mốc quan trọng trong thời kỳ.</p>
                        </div>
                      </div>
                      <div className="material-figures-grid">
                        {selectedMaterial.keyFigures.map((figure) => (
                          <article key={figure.name} className="figure-card">
                            <div className="figure-avatar">{getInitial(figure.name)}</div>
                            <div>
                              <h3>{figure.name}</h3>
                              {figure.role && <span className="figure-role">{figure.role}</span>}
                              {figure.contribution && <p>{figure.contribution}</p>}
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </div>

                <aside className="material-sidebar">
                  <section className="material-side-card">
                    <h3><FileText size={15} /> Mục lục nhanh</h3>
                    <nav className="material-toc" aria-label="Mục lục tài liệu">
                      {selectedMaterial.timeline?.length > 0 && <a href="#section-timeline">Dòng thời gian trọng tâm</a>}
                      {selectedMaterial.sections?.map((sec, idx) => (
                        <a key={sec.heading} href={`#section-${idx}`}>{sec.heading}</a>
                      ))}
                      {selectedMaterial.keyFigures?.length > 0 && <a href="#section-figures">Nhân vật lịch sử tiêu biểu</a>}
                      {selectedMaterial.examTips?.length > 0 && <a href="#section-tips">Mẹo ghi nhớ ôn thi</a>}
                    </nav>
                  </section>

                  {selectedMaterial.examTips?.length > 0 && (
                    <section className="material-side-card material-tips-card" id="section-tips">
                      <h3><Lightbulb size={15} /> Mẹo ghi nhớ & trọng tâm</h3>
                      <ul className="material-tips-list">
                        {selectedMaterial.examTips.map((tip, idx) => (
                          <li key={idx}><Sparkles size={13} /> <span>{tip}</span></li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {selectedMaterial.package && (
                    <section className="material-side-card material-cta-card">
                      <span className="material-cta-kicker"><Trophy size={13} /> THỰC HÀNH NGAY</span>
                      <h3>Sẵn sàng kiểm tra kiến thức?</h3>
                      <p>Hoàn thành các chặng trắc nghiệm của gói <strong>{selectedMaterial.package.name}</strong> để củng cố kiến thức vừa đọc.</p>
                      <button
                        type="button"
                        className="material-primary-btn full-width"
                        onClick={() => openPackageQuiz(selectedMaterial.package)}
                      >
                        Vào luyện tập ngay <ArrowRight size={14} />
                      </button>
                    </section>
                  )}

                  {selectedMaterial.relatedMaterials?.length > 0 && (
                    <section className="material-side-card">
                      <h3><Compass size={15} /> Chuyên đề khác</h3>
                      <ul className="related-materials-list">
                        {selectedMaterial.relatedMaterials.slice(0, 4).map((item) => (
                          <li key={item._id}>
                            <button type="button" onClick={() => onNavigate(`/materials/${encodeURIComponent(item.slug)}`)}>
                              <span>{item.period}</span>
                              <strong>{item.title}</strong>
                              <small>~{item.readMinutes} phút đọc</small>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </aside>
              </div>
            </>
          ) : (
            <div className="materials-empty">
              <BookOpen size={24} />
              <strong>Không tìm thấy tài liệu ôn tập</strong>
              <span>Tài liệu này có thể chưa được phát hành hoặc đường dẫn không hợp lệ.</span>
              <button type="button" onClick={() => onNavigate("/materials")}>Quay lại thư viện tài liệu</button>
            </div>
          )}
        </div>
      ) : (
        <div className="materials-page">
          <section className="materials-hero">
            <div className="materials-hero-copy">
              <span className="materials-kicker"><Sparkles size={12} /> THƯ VIỆN TƯ LIỆU LỊCH SỬ</span>
              <h1>Tài liệu ôn tập Lịch sử Việt Nam</h1>
              <p>Đọc tóm tắt hệ thống, dòng thời gian, nhân vật tiêu biểu và mẹo ghi nhớ trước khi bước vào từng gói câu hỏi trắc nghiệm.</p>
            </div>
            <div className="materials-hero-stats">
              <article><strong>{materials.length}</strong><span>Chuyên đề tài liệu</span></article>
              <article><strong>{totalMilestones}</strong><span>Dấu mốc lịch sử</span></article>
              <article><strong>{totalMinutes}</strong><span>Phút đọc trọn bộ</span></article>
            </div>
          </section>

          <div className="materials-mode-tabs" role="tablist" aria-label="Chế độ học trong Tài liệu">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "library"}
              className={activeTab === "library" ? "materials-mode-tab active" : "materials-mode-tab"}
              onClick={() => { setActiveTab("library"); onNavigate("/materials"); }}
            >
              <BookOpen size={14} />
              <span>Thư viện tài liệu</span>
              <em>{materials.length}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "mistakes"}
              className={activeTab === "mistakes" ? "materials-mode-tab active" : "materials-mode-tab"}
              onClick={() => { setActiveTab("mistakes"); onNavigate("/materials/mistakes"); }}
            >
              <RotateCcw size={14} />
              <span>Ôn lại câu làm sai</span>
              <em>{counts.pendingMistakes}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "flashcards"}
              className={activeTab === "flashcards" ? "materials-mode-tab active" : "materials-mode-tab"}
              onClick={() => { setActiveTab("flashcards"); onNavigate("/materials/flashcards"); }}
            >
              <Layers size={14} />
              <span>Thẻ ghi nhớ Flashcards</span>
              <em>{counts.totalFlashcards}</em>
            </button>
          </div>

          {activeTab === "library" ? (
          <section className="materials-browser">
            <label className="materials-search">
              <Search size={17} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm tài liệu theo thời kỳ, sự kiện (Bạch Đằng, Điện Biên Phủ, Đổi mới...) hoặc nhân vật..."
                aria-label="Tìm kiếm tài liệu ôn tập"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Xóa từ khóa tìm kiếm">
                  <X size={15} />
                </button>
              )}
            </label>

            <div className="materials-periods" aria-label="Lọc tài liệu theo thời kỳ">
              <button
                type="button"
                className={period === "Tất cả thời kỳ" ? "period-chip selected" : "period-chip"}
                onClick={() => setPeriod("Tất cả thời kỳ")}
              >
                Tất cả thời kỳ
              </button>
              {periods.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={period === item ? "period-chip selected" : "period-chip"}
                  onClick={() => setPeriod(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="materials-loading">Đang tải thư viện tài liệu ôn tập...</div>
            ) : filteredMaterials.length ? (
              <div className="materials-grid">
                {filteredMaterials.map((item) => (
                  <article className="material-card" key={item._id}>
                    <div className="material-card-cover">
                      {item.coverImage ? (
                        <img src={item.coverImage} alt={`Minh họa ${item.title}`} />
                      ) : (
                        <BookOpen size={44} />
                      )}
                      <span className="material-card-period">{item.period}</span>
                      <span className="material-card-time"><Clock3 size={12} /> {item.readMinutes} phút</span>
                    </div>
                    <div className="material-card-body">
                      <h2>{item.title}</h2>
                      <p>{item.summary}</p>
                      <div className="material-card-meta">
                        <span><Calendar size={13} /> {item.timelineCount || item.timeline?.length || 0} mốc thời gian</span>
                        <span><Users size={13} /> {item.keyFigureCount || item.keyFigures?.length || 0} nhân vật</span>
                      </div>
                      <div className="material-card-actions">
                        <button
                          type="button"
                          className="material-read-btn"
                          onClick={() => onNavigate(`/materials/${encodeURIComponent(item.slug)}`)}
                        >
                          <BookOpen size={14} /> Đọc tài liệu
                        </button>
                        {item.package && (
                          <button
                            type="button"
                            className="material-quiz-btn"
                            onClick={() => openPackageQuiz(item.package)}
                          >
                            Luyện tập <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="materials-empty">
                <Search size={22} />
                <strong>Không tìm thấy tài liệu phù hợp</strong>
                <span>Hãy thử đổi từ khóa hoặc chọn thời kỳ khác.</span>
                <button type="button" onClick={() => { setQuery(""); setPeriod("Tất cả thời kỳ"); }}>Xem tất cả tài liệu</button>
              </div>
            )}
          </section>
          ) : (
            <ReviewPage
              user={user}
              onLogout={onLogout}
              onNavigate={onNavigate}
              initialTab={activeTab}
              initialMaterialSlug={initialMaterialSlug}
              embedded
              onCountsChange={setCounts}
            />
          )}
        </div>
      )}

      <footer className="study-footer">
        <a className="footer-brand" href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}>Sử Ký</a>
        <span>© 2026 Sử Ký · Nền tảng học lịch sử Việt Nam tương tác.</span>
        <a href="/packages" onClick={(event) => { event.preventDefault(); onNavigate("/packages"); }}>Khám phá gói câu hỏi</a>
      </footer>
    </main>
  );
}
