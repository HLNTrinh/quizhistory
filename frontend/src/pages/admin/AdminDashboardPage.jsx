import { useEffect, useMemo, useState } from "react";
import {
  Award, BookOpenCheck, CheckCircle2, ClipboardList, Database, FileText,
  HelpCircle, Layers, Lock, LogOut, Plus, RefreshCw, ShieldCheck, Trash2, Trophy, Unlock, Users
} from "lucide-react";
import { adminApi, clearAdminToken } from "../../lib/api.js";
import "./AdminPages.css";

const numberFormat = new Intl.NumberFormat("vi-VN");

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
  } catch {
    return "—";
  }
}

export default function AdminDashboardPage({ admin, onLogout, onNavigate }) {
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [packages, setPackages] = useState([]);
  const [materials, setMaterials] = useState([]);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Question manager state
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [selectedSetId, setSelectedSetId] = useState("");
  const [qContent, setQContent] = useState("");
  const [qOptions, setQOptions] = useState(["", "", "", ""]);
  const [qAnswerIndex, setQAnswerIndex] = useState(0);
  const [qDifficulty, setQDifficulty] = useState("medium");
  const [qExplanation, setQExplanation] = useState("");
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Material manager state
  const [mTitle, setMTitle] = useState("");
  const [mPeriod, setMPeriod] = useState("");
  const [mPackageId, setMPackageId] = useState("");
  const [mReadMinutes, setMReadMinutes] = useState(5);
  const [mSummary, setMSummary] = useState("");
  const [mTimelineText, setMTimelineText] = useState("");
  const [mSectionHeading, setMSectionHeading] = useState("");
  const [mSectionContent, setMSectionContent] = useState("");
  const [mExamTipsText, setMExamTipsText] = useState("");
  const [savingMaterial, setSavingMaterial] = useState(false);

  function handleAuthError(loadError) {
    if (loadError.status === 401 || loadError.status === 403) {
      clearAdminToken();
      onLogout();
      return true;
    }
    return false;
  }

  async function loadAll(signal) {
    setLoading(true);
    setError("");
    try {
      const [nextOverview, nextUsers, nextPackages, nextMaterials] = await Promise.all([
        adminApi("/admin/overview"),
        adminApi("/admin/users"),
        adminApi("/admin/packages"),
        adminApi("/admin/materials")
      ]);
      if (signal?.aborted) return;

      setOverview(nextOverview);
      setUsers(nextUsers);
      setPackages(nextPackages);
      setMaterials(nextMaterials);

      if (nextPackages.length) {
        const activePkg = nextPackages.find((p) => p._id === selectedPackageId) || nextPackages[0];
        setSelectedPackageId(activePkg._id);
        const sets = activePkg.questionSets || [];
        if (sets.length) {
          const activeSet = sets.find((s) => s._id === selectedSetId) || sets[0];
          setSelectedSetId(activeSet._id);
        } else {
          setSelectedSetId("");
        }
      }
    } catch (loadError) {
      if (signal?.aborted) return;
      if (!handleAuthError(loadError)) setError(loadError.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, []);

  async function handleSyncDatabase() {
    setSyncing(true);
    setError("");
    setNotice("");
    try {
      const result = await adminApi("/admin/sync", { method: "POST" });
      await loadAll();
      setNotice(`${result.message} (${result.totals.students} học viên, ${result.totals.packages} gói, ${result.totals.questions} câu hỏi, ${result.totals.materials} tài liệu, ${result.totals.rankings} bảng xếp hạng).`);
    } catch (syncError) {
      if (!handleAuthError(syncError)) setError(syncError.message);
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleUserStatus(targetUser) {
    const nextStatus = targetUser.status === "locked" ? "active" : "locked";
    setBusyId(targetUser.id);
    setError("");
    setNotice("");
    try {
      await adminApi(`/admin/users/${targetUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus })
      });
      await loadAll();
      setNotice(`Đã ${nextStatus === "locked" ? "khoá" : "mở khoá"} tài khoản ${targetUser.email}.`);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleToggleUserRole(targetUser) {
    const nextRole = targetUser.role === "admin" ? "student" : "admin";
    setBusyId(targetUser.id);
    setError("");
    setNotice("");
    try {
      await adminApi(`/admin/users/${targetUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole })
      });
      await loadAll();
      setNotice(`Đã cập nhật vai trò ${targetUser.email} thành ${nextRole === "admin" ? "Quản trị viên" : "Học sinh"}.`);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleCreateQuestion(event) {
    event.preventDefault();
    if (!selectedSetId) return;
    setSavingQuestion(true);
    setError("");
    setNotice("");
    try {
      await adminApi("/admin/questions", {
        method: "POST",
        body: JSON.stringify({
          questionSetId: selectedSetId,
          content: qContent,
          options: qOptions,
          answerIndex: Number(qAnswerIndex),
          difficulty: qDifficulty,
          explanation: qExplanation
        })
      });
      setQContent("");
      setQOptions(["", "", "", ""]);
      setQAnswerIndex(0);
      setQExplanation("");
      await loadAll();
      setNotice("Đã thêm câu hỏi mới và đồng bộ sang cổng Học viên.");
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setSavingQuestion(false);
    }
  }

  async function handleDeleteQuestion(questionId) {
    setBusyId(questionId);
    setError("");
    setNotice("");
    try {
      await adminApi(`/admin/questions/${questionId}`, { method: "DELETE" });
      await loadAll();
      setNotice("Đã xóa câu hỏi và đồng bộ lại số lượng câu.");
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleCreateMaterial(event) {
    event.preventDefault();
    setSavingMaterial(true);
    setError("");
    setNotice("");
    try {
      await adminApi("/admin/materials", {
        method: "POST",
        body: JSON.stringify({
          title: mTitle,
          period: mPeriod,
          packageId: mPackageId || null,
          readMinutes: Number(mReadMinutes) || 5,
          summary: mSummary,
          timelineText: mTimelineText,
          sectionHeading: mSectionHeading,
          sectionContent: mSectionContent,
          examTipsText: mExamTipsText
        })
      });
      setMTitle("");
      setMPeriod("");
      setMPackageId("");
      setMReadMinutes(5);
      setMSummary("");
      setMTimelineText("");
      setMSectionHeading("");
      setMSectionContent("");
      setMExamTipsText("");
      await loadAll();
      setNotice("Đã thêm tài liệu ôn tập mới và đồng bộ lên mục Tài liệu & Flashcards.");
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setSavingMaterial(false);
    }
  }

  async function handleDeleteMaterial(materialId) {
    setBusyId(materialId);
    setError("");
    setNotice("");
    try {
      await adminApi(`/admin/materials/${materialId}`, { method: "DELETE" });
      await loadAll();
      setNotice("Đã xóa tài liệu ôn tập.");
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  const activePackage = useMemo(
    () => packages.find((p) => p._id === selectedPackageId) || packages[0] || null,
    [packages, selectedPackageId]
  );

  const activeSet = useMemo(() => {
    const sets = activePackage?.questionSets || [];
    return sets.find((s) => s._id === selectedSetId) || sets[0] || null;
  }, [activePackage, selectedSetId]);

  const totals = overview?.totals;

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div>
          <span className="admin-kicker"><ShieldCheck size={13} /> BẢNG ĐIỀU KHIỂN QUẢN TRỊ · ĐỒNG BỘ MONGODB</span>
          <h1>Xin chào, {admin?.name || "quản trị viên"}</h1>
          <p>{admin?.email} · Vai trò: quản trị viên</p>
        </div>
        <div className="admin-topbar-actions">
          <button type="button" className="admin-primary" onClick={handleSyncDatabase} disabled={syncing}>
            <Database size={14} /> {syncing ? "Đang đồng bộ..." : "Đồng bộ CSDL"}
          </button>
          <button type="button" className="admin-ghost" onClick={() => loadAll()} disabled={loading}>
            <RefreshCw size={14} /> Làm mới
          </button>
          <button type="button" className="admin-ghost" onClick={() => onNavigate("/app")}>
            <BookOpenCheck size={14} /> Cổng học tập
          </button>
          <button type="button" className="admin-danger" onClick={onLogout}>
            <LogOut size={14} /> Đăng xuất
          </button>
        </div>
      </header>

      {error && <div className="admin-error-banner" role="alert">{error}</div>}
      {notice && (
        <div className="admin-success-banner" role="status">
          <CheckCircle2 size={15} /> <span>{notice}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="admin-loading">Đang tải và đồng bộ số liệu hệ thống...</div>
      ) : (
        <>
          <section className="admin-stat-grid">
            <article className="admin-stat">
              <span className="admin-stat-icon"><Users size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.students) : "—"}</strong>
                <span>Học sinh</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon admin-stat-icon-admin"><ShieldCheck size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.admins) : "—"}</strong>
                <span>Quản trị viên</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon"><Layers size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.packages) : "—"}</strong>
                <span>Gói chuyên đề</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon"><ClipboardList size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.questionSets) : "—"}</strong>
                <span>Chặng câu hỏi</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon"><HelpCircle size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.questions) : "—"}</strong>
                <span>Câu hỏi trắc nghiệm</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon admin-stat-icon-admin"><FileText size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.materials) : "—"}</strong>
                <span>Tài liệu ôn tập</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon"><Award size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.rankings) : "—"}</strong>
                <span>Bảng xếp hạng</span>
              </div>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-icon"><Trophy size={17} /></span>
              <div>
                <strong>{totals ? numberFormat.format(totals.attempts) : "—"}</strong>
                <span>Lượt làm bài</span>
              </div>
            </article>
          </section>

          <nav className="admin-tabs" aria-label="Quản lý dữ liệu hệ thống">
            <button type="button" className={tab === "overview" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("overview")}>
              Tổng quan đồng bộ
            </button>
            <button type="button" className={tab === "users" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("users")}>
              Học viên & Quản trị ({users.length})
            </button>
            <button type="button" className={tab === "questions" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("questions")}>
              Gói & Câu hỏi ({totals?.questions || 0})
            </button>
            <button type="button" className={tab === "materials" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("materials")}>
              Tài liệu ôn tập ({materials.length})
            </button>
          </nav>

          {tab === "overview" && (
            <div className="admin-columns-3">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Tài khoản mới nhất</h2>
                  <span>{overview?.latestUsers?.length || 0} tài khoản</span>
                </div>
                {overview?.latestUsers?.length ? (
                  <table className="admin-table">
                    <thead>
                      <tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Điểm</th></tr>
                    </thead>
                    <tbody>
                      {overview.latestUsers.map((user) => (
                        <tr key={user.id}>
                          <td>{user.name}</td>
                          <td className="admin-muted">{user.email}</td>
                          <td><span className={`admin-badge ${user.role === "admin" ? "is-admin" : ""}`}>{user.role === "admin" ? "Quản trị" : "Học sinh"}</span></td>
                          <td className="admin-score-cell">{numberFormat.format(user.totalScore || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="admin-empty">Chưa có tài khoản nào.</p>}
              </section>

              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Lượt làm bài gần đây</h2>
                  <span>{overview?.latestAttempts?.length || 0} lượt</span>
                </div>
                {overview?.latestAttempts?.length ? (
                  <ul className="admin-attempt-list">
                    {overview.latestAttempts.map((attempt) => (
                      <li key={attempt.id}>
                        <div>
                          <strong>{attempt.studentName}</strong>
                          <span>{formatDate(attempt.completedAt)}</span>
                        </div>
                        <span className="admin-attempt-score">{attempt.score}/{attempt.totalQuestions || 0}</span>
                        <span className="admin-attempt-accuracy">{attempt.accuracy || 0}%</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="admin-empty">Chưa có lượt làm bài nào.</p>}
              </section>

              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Xếp hạng đã đồng bộ</h2>
                  <span>{overview?.topRankings?.length || 0} học viên</span>
                </div>
                {overview?.topRankings?.length ? (
                  <ul className="admin-attempt-list">
                    {overview.topRankings.map((entry) => (
                      <li key={entry.userId}>
                        <span className="admin-rank-pill">#{entry.rank}</span>
                        <div>
                          <strong>{entry.name}</strong>
                          <span>{entry.completedPackages} gói · {entry.completedSets} chặng</span>
                        </div>
                        <span className="admin-attempt-score">{numberFormat.format(entry.totalScore)} đ</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="admin-empty">Chưa có dữ liệu xếp hạng.</p>}
              </section>
            </div>
          )}

          {tab === "users" && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2>Danh sách tài khoản đồng bộ trong MongoDB</h2>
                <span>Tổng {users.length} tài khoản</span>
              </div>
              <div className="admin-table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Họ tên</th>
                      <th>Email</th>
                      <th>Vai trò</th>
                      <th>Tổng điểm</th>
                      <th>Hoàn thành</th>
                      <th>Trạng thái</th>
                      <th>Ngày tạo</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => {
                      const isSelf = item.id === admin?.id;
                      return (
                        <tr key={item.id}>
                          <td><strong>{item.name}</strong></td>
                          <td className="admin-muted">{item.email}</td>
                          <td><span className={`admin-badge ${item.role === "admin" ? "is-admin" : ""}`}>{item.role === "admin" ? "Quản trị" : "Học sinh"}</span></td>
                          <td className="admin-score-cell">{numberFormat.format(item.totalScore)} đ</td>
                          <td className="admin-muted">{item.completedPackages} gói · {item.completedSets} bộ</td>
                          <td>
                            <span className={`admin-badge ${item.status === "locked" ? "is-locked" : "is-active"}`}>
                              {item.status === "locked" ? "Đã khoá" : "Hoạt động"}
                            </span>
                          </td>
                          <td className="admin-muted">{formatDate(item.createdAt)}</td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-mini-btn"
                                disabled={isSelf || busyId === item.id}
                                onClick={() => handleToggleUserStatus(item)}
                              >
                                {item.status === "locked" ? <><Unlock size={12} /> Mở</> : <><Lock size={12} /> Khoá</>}
                              </button>
                              <button
                                type="button"
                                className="admin-mini-btn"
                                disabled={isSelf || busyId === item.id}
                                onClick={() => handleToggleUserRole(item)}
                              >
                                {item.role === "admin" ? "Hạ học sinh" : "Cấp Admin"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "questions" && (
            <div className="admin-columns">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Ngân hàng câu hỏi ({activeSet?.questions?.length || 0} câu trong chặng)</h2>
                </div>
                <div className="admin-selectors">
                  <label>
                    <span>Gói chuyên đề</span>
                    <select
                      value={activePackage?._id || ""}
                      onChange={(event) => {
                        const pkg = packages.find((p) => p._id === event.target.value);
                        setSelectedPackageId(event.target.value);
                        setSelectedSetId(pkg?.questionSets?.[0]?._id || "");
                      }}
                    >
                      {packages.map((pkg) => (
                        <option key={pkg._id} value={pkg._id}>{pkg.name} ({pkg.questionCount} câu)</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Chặng câu hỏi</span>
                    <select
                      value={activeSet?._id || ""}
                      onChange={(event) => setSelectedSetId(event.target.value)}
                    >
                      {(activePackage?.questionSets || []).map((s) => (
                        <option key={s._id} value={s._id}>{s.name} ({s.questionCount} câu)</option>
                      ))}
                    </select>
                  </label>
                </div>

                {activeSet?.questions?.length ? (
                  <ul className="admin-question-list">
                    {activeSet.questions.map((q, idx) => (
                      <li key={q._id}>
                        <div className="admin-question-head">
                          <strong>Câu {idx + 1}: {q.content}</strong>
                          <button
                            type="button"
                            className="admin-mini-btn is-danger"
                            disabled={busyId === q._id}
                            onClick={() => handleDeleteQuestion(q._id)}
                          >
                            <Trash2 size={12} /> Xóa
                          </button>
                        </div>
                        <div className="admin-question-opts">
                          {q.options.map((opt, optIdx) => (
                            <span key={optIdx} className={optIdx === q.answerIndex ? "is-correct" : ""}>
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                          ))}
                        </div>
                        {q.explanation && <p className="admin-question-explain">Giải thích: {q.explanation}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="admin-empty">Chặng này chưa có câu hỏi nào.</p>}
              </section>

              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Thêm câu hỏi mới</h2>
                  <span>Đồng bộ tức thì sang Học viên</span>
                </div>
                <form className="admin-form" onSubmit={handleCreateQuestion}>
                  <label>
                    <span>Nội dung câu hỏi</span>
                    <textarea
                      rows={3}
                      value={qContent}
                      onChange={(event) => setQContent(event.target.value)}
                      placeholder="Nhập câu hỏi lịch sử..."
                      required
                    />
                  </label>
                  <div className="admin-form-grid">
                    {qOptions.map((opt, idx) => (
                      <label key={idx}>
                        <span>Đáp án {String.fromCharCode(65 + idx)}</span>
                        <input
                          value={opt}
                          onChange={(event) => {
                            const next = [...qOptions];
                            next[idx] = event.target.value;
                            setQOptions(next);
                          }}
                          placeholder={`Nhập đáp án ${String.fromCharCode(65 + idx)}`}
                          required
                        />
                      </label>
                    ))}
                  </div>
                  <div className="admin-form-grid">
                    <label>
                      <span>Đáp án đúng</span>
                      <select value={qAnswerIndex} onChange={(event) => setQAnswerIndex(Number(event.target.value))}>
                        <option value={0}>Đáp án A</option>
                        <option value={1}>Đáp án B</option>
                        <option value={2}>Đáp án C</option>
                        <option value={3}>Đáp án D</option>
                      </select>
                    </label>
                    <label>
                      <span>Độ khó</span>
                      <select value={qDifficulty} onChange={(event) => setQDifficulty(event.target.value)}>
                        <option value="easy">Cơ bản</option>
                        <option value="medium">Trung bình</option>
                        <option value="hard">Thử thách</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    <span>Lời giải thích</span>
                    <textarea
                      rows={2}
                      value={qExplanation}
                      onChange={(event) => setQExplanation(event.target.value)}
                      placeholder="Giải thích đáp án đúng cho học viên..."
                    />
                  </label>
                  <button type="submit" className="admin-submit" disabled={savingQuestion || !activeSet?._id}>
                    <Plus size={15} /> {savingQuestion ? "Đang lưu..." : "Thêm câu hỏi vào chặng"}
                  </button>
                </form>
              </section>
            </div>
          )}

          {tab === "materials" && (
            <div className="admin-columns">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Tài liệu ôn tập ({materials.length})</h2>
                  <span>Đồng bộ mục Tài liệu & Flashcards</span>
                </div>
                {materials.length ? (
                  <ul className="admin-material-list">
                    {materials.map((item) => (
                      <li key={item._id}>
                        <div className="admin-material-copy">
                          <span className="admin-badge">{item.period}</span>
                          <strong>{item.title}</strong>
                          <p>{item.summary}</p>
                          <small>{item.timelineCount} mốc thời gian · {item.keyFigureCount} nhân vật · ~{item.readMinutes} phút{item.packageName ? ` · Gói: ${item.packageName}` : ""}</small>
                        </div>
                        <button
                          type="button"
                          className="admin-mini-btn is-danger"
                          disabled={busyId === item._id}
                          onClick={() => handleDeleteMaterial(item._id)}
                        >
                          <Trash2 size={12} /> Xóa
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="admin-empty">Chưa có tài liệu nào.</p>}
              </section>

              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Thêm tài liệu ôn tập mới</h2>
                  <span>Tự sinh Flashcards nếu có mốc thời gian</span>
                </div>
                <form className="admin-form" onSubmit={handleCreateMaterial}>
                  <div className="admin-form-grid">
                    <label>
                      <span>Tiêu đề tài liệu</span>
                      <input value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="VD: Kháng chiến chống Tống 1075-1077" required />
                    </label>
                    <label>
                      <span>Thời kỳ</span>
                      <input value={mPeriod} onChange={(e) => setMPeriod(e.target.value)} placeholder="VD: Thế kỷ XI" required />
                    </label>
                  </div>
                  <div className="admin-form-grid">
                    <label>
                      <span>Liên kết gói câu hỏi</span>
                      <select value={mPackageId} onChange={(e) => setMPackageId(e.target.value)}>
                        <option value="">-- Không bắt buộc --</option>
                        {packages.map((pkg) => (
                          <option key={pkg._id} value={pkg._id}>{pkg.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Thời gian đọc (phút)</span>
                      <input type="number" min={1} max={60} value={mReadMinutes} onChange={(e) => setMReadMinutes(e.target.value)} />
                    </label>
                  </div>
                  <label>
                    <span>Tóm tắt ngắn</span>
                    <textarea rows={2} value={mSummary} onChange={(e) => setMSummary(e.target.value)} placeholder="Tóm tắt nội dung cốt lõi của chuyên đề..." />
                  </label>
                  <label>
                    <span>Dòng thời gian (mỗi dòng: Năm | Sự kiện | Chi tiết)</span>
                    <textarea rows={3} value={mTimelineText} onChange={(e) => setMTimelineText(e.target.value)} placeholder={"1075 | Tập kích Ung Châu | Lý Thường Kiệt chủ động tiến công.\n1077 | Phòng tuyến Như Nguyệt | Chặn đứng quân Tống."} />
                  </label>
                  <label>
                    <span>Tiêu đề mục nội dung chính</span>
                    <input value={mSectionHeading} onChange={(e) => setMSectionHeading(e.target.value)} placeholder="1. Bối cảnh và diễn biến chính" />
                  </label>
                  <label>
                    <span>Nội dung chi tiết</span>
                    <textarea rows={3} value={mSectionContent} onChange={(e) => setMSectionContent(e.target.value)} placeholder="Nội dung bài học..." />
                  </label>
                  <label>
                    <span>Mẹo ghi nhớ (mỗi dòng 1 ý)</span>
                    <textarea rows={2} value={mExamTipsText} onChange={(e) => setMExamTipsText(e.target.value)} placeholder="Ghi nhớ tư tưởng Tiên phát chế nhân của Lý Thường Kiệt." />
                  </label>
                  <button type="submit" className="admin-submit" disabled={savingMaterial}>
                    <Plus size={15} /> {savingMaterial ? "Đang tạo..." : "Xuất bản tài liệu ôn tập"}
                  </button>
                </form>
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
