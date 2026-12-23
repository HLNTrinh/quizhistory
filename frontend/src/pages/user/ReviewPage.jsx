import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Check, CheckCircle2, Compass,
  FileText, Layers, LogOut, Map, Medal, RotateCcw, Shuffle, Sparkles, Trophy, XCircle
} from "lucide-react";
import BrandMark from "../../components/BrandMark.jsx";
import UserAvatar from "../../components/UserAvatar.jsx";
import { api } from "../../lib/api.js";
import "./StudyHomePage.css";
import "./ReviewPage.css";

function readKnownCards(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function ReviewPage({
  user,
  onLogout,
  onNavigate,
  initialTab = "mistakes",
  initialMaterialSlug = "",
  embedded = false,
  onCountsChange
}) {
  const [tab, setTab] = useState(initialTab);
  const [error, setError] = useState("");

  // Mistakes state
  const [mistakesData, setMistakesData] = useState(null);
  const [loadingMistakes, setLoadingMistakes] = useState(true);
  const [mistakePeriod, setMistakePeriod] = useState("Tất cả thời kỳ");
  const [practicing, setPracticing] = useState(false);
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceAnswers, setPracticeAnswers] = useState({});
  const [practiceResult, setPracticeResult] = useState(null);
  const [submittingPractice, setSubmittingPractice] = useState(false);

  // Flashcards state
  const storageKey = `quizhistory-flashcards-known-${user._id || user.email}`;
  const [flashcardsData, setFlashcardsData] = useState({ total: 0, periods: [], cards: [] });
  const [loadingFlashcards, setLoadingFlashcards] = useState(true);
  const [cardPeriod, setCardPeriod] = useState("Tất cả thời kỳ");
  const [materialFilter, setMaterialFilter] = useState(initialMaterialSlug);
  const [cardType, setCardType] = useState("all");
  const [onlyUnknown, setOnlyUnknown] = useState(false);
  const [knownIds, setKnownIds] = useState(() => readKnownCards(storageKey));
  const [shuffledOrder, setShuffledOrder] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setMaterialFilter(initialMaterialSlug);
    if (initialMaterialSlug) setCardPeriod("Tất cả thời kỳ");
    setCardIndex(0);
    setFlipped(false);
  }, [initialMaterialSlug]);

  async function loadMistakes() {
    setLoadingMistakes(true);
    try {
      const result = await api("/review/mistakes");
      setMistakesData(result);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoadingMistakes(false);
    }
  }

  async function loadFlashcards() {
    setLoadingFlashcards(true);
    try {
      const result = await api("/review/flashcards");
      setFlashcardsData(result);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoadingFlashcards(false);
    }
  }

  useEffect(() => {
    loadMistakes();
    loadFlashcards();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(knownIds));
    } catch {
      // ignore storage quota errors
    }
  }, [knownIds, storageKey]);

  const pendingMistakes = mistakesData?.pending || [];
  const masteredMistakes = mistakesData?.mastered || [];
  const mistakePeriods = useMemo(
    () => [...new Set(pendingMistakes.map((item) => item.period).filter(Boolean))],
    [pendingMistakes]
  );

  const visiblePending = useMemo(() => {
    if (mistakePeriod === "Tất cả thời kỳ") return pendingMistakes;
    return pendingMistakes.filter((item) => item.period === mistakePeriod);
  }, [mistakePeriod, pendingMistakes]);

  function startPractice(items) {
    if (!items.length) return;
    setPracticeQuestions(items);
    setPracticeIndex(0);
    setPracticeAnswers({});
    setPracticeResult(null);
    setPracticing(true);
  }

  async function submitPractice() {
    setSubmittingPractice(true);
    setError("");
    try {
      const payload = {
        answers: practiceQuestions.map((q) => ({
          questionId: q._id,
          selectedIndex: practiceAnswers[q._id]
        }))
      };
      const result = await api("/review/mistakes/submit", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setPracticeResult(result);
      await loadMistakes();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmittingPractice(false);
    }
  }

  function exitPractice() {
    setPracticing(false);
    setPracticeResult(null);
    setPracticeQuestions([]);
    setPracticeAnswers({});
    loadMistakes();
  }

  const knownSet = useMemo(() => new Set(knownIds), [knownIds]);

  const baseFilteredCards = useMemo(() => {
    return flashcardsData.cards.filter((card) => {
      if (materialFilter && card.materialSlug !== materialFilter) return false;
      if (cardPeriod !== "Tất cả thời kỳ" && card.period !== cardPeriod) return false;
      if (cardType !== "all" && card.type !== cardType) return false;
      return true;
    });
  }, [flashcardsData.cards, materialFilter, cardPeriod, cardType]);

  const activeDeck = useMemo(() => {
    let list = onlyUnknown
      ? baseFilteredCards.filter((card) => !knownSet.has(card.id))
      : baseFilteredCards;

    if (shuffledOrder) {
      const rank = new Map(shuffledOrder.map((id, idx) => [id, idx]));
      list = [...list].sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
    }
    return list;
  }, [baseFilteredCards, onlyUnknown, knownSet, shuffledOrder]);

  const safeCardIndex = activeDeck.length ? Math.min(cardIndex, activeDeck.length - 1) : 0;
  const currentCard = activeDeck[safeCardIndex] || null;
  const deckKnownCount = baseFilteredCards.filter((card) => knownSet.has(card.id)).length;
  const deckPercent = baseFilteredCards.length
    ? Math.round((deckKnownCount / baseFilteredCards.length) * 100)
    : 0;

  const activeMaterialTitle = useMemo(() => {
    if (!materialFilter) return "";
    return flashcardsData.cards.find((card) => card.materialSlug === materialFilter)?.materialTitle || materialFilter;
  }, [flashcardsData.cards, materialFilter]);

  function switchTab(nextTab) {
    setTab(nextTab);
    onNavigate(nextTab === "flashcards" ? "/materials/flashcards" : "/materials/mistakes");
  }

  function goCard(delta) {
    if (!activeDeck.length) return;
    setFlipped(false);
    setCardIndex((prev) => (prev + delta + activeDeck.length) % activeDeck.length);
  }

  function markCard(known) {
    if (!currentCard) return;
    setKnownIds((prev) => {
      const next = new Set(prev);
      if (known) next.add(currentCard.id);
      else next.delete(currentCard.id);
      return [...next];
    });
    if (activeDeck.length > 1) {
      setFlipped(false);
      setCardIndex((prev) => {
        if (onlyUnknown && known) return Math.min(prev, Math.max(0, activeDeck.length - 2));
        return (prev + 1) % activeDeck.length;
      });
    }
  }

  function handleShuffle() {
    setShuffledOrder(shuffleArray(baseFilteredCards.map((card) => card.id)));
    setCardIndex(0);
    setFlipped(false);
  }

  function resetCurrentDeck() {
    const deckIds = new Set(baseFilteredCards.map((card) => card.id));
    setKnownIds((prev) => prev.filter((id) => !deckIds.has(id)));
    setShuffledOrder(null);
    setCardIndex(0);
    setFlipped(false);
  }

  useEffect(() => {
    if (tab !== "flashcards") return undefined;
    function onKeyDown(event) {
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.code === "Space" || event.key === "Enter") {
        if (tag === "BUTTON" && event.key === "Enter") return;
        event.preventDefault();
        setFlipped((prev) => !prev);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goCard(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goCard(-1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const currentPracticeQuestion = practiceQuestions[practiceIndex] || null;

  useEffect(() => {
    if (onCountsChange) {
      onCountsChange({
        pendingMistakes: mistakesData?.summary?.pendingCount ?? 0,
        totalFlashcards: flashcardsData.total || 0
      });
    }
  }, [mistakesData, flashcardsData.total, onCountsChange]);

  const workspaceContent = tab === "mistakes" ? (
          loadingMistakes ? (
            <div className="review-loading">Đang tổng hợp lịch sử câu làm sai...</div>
          ) : practicing ? (
            practiceResult ? (
              <section className="review-result-card">
                <span className="result-trophy"><Trophy size={26} /></span>
                <span className="review-overline">KẾT QUẢ ÔN LẠI</span>
                <h2>{practiceResult.score}/{practiceResult.totalQuestions} câu đúng</h2>
                <p>
                  {practiceResult.newlyMastered > 0
                    ? `Chúc mừng! Em đã khắc phục thêm ${practiceResult.newlyMastered} câu hỏi.`
                    : "Em hãy xem lại lời giải chi tiết bên dưới rồi thử lại nhé."}
                </p>
                <div className="review-answer-list">
                  {practiceResult.review.map((item, idx) => (
                    <article key={item.questionId || idx} className={item.isCorrect ? "is-correct" : "is-wrong"}>
                      <h3><span>{idx + 1}.</span> {item.prompt}</h3>
                      <p className="correct-answer"><CheckCircle2 size={15} /> Đáp án đúng: {item.options[item.answerIndex]}</p>
                      {!item.isCorrect && (
                        <p className="wrong-answer"><XCircle size={15} /> Em chọn: {item.options[item.selectedIndex]}</p>
                      )}
                      {item.explanation && <p className="explanation">{item.explanation}</p>}
                    </article>
                  ))}
                </div>
                <div className="review-result-actions">
                  <button type="button" className="review-primary-btn" onClick={exitPractice}>
                    Quay lại danh sách ôn tập <ArrowRight size={15} />
                  </button>
                </div>
              </section>
            ) : (
              <section className="review-practice-card">
                <div className="review-practice-top">
                  <button type="button" className="review-ghost-btn" onClick={exitPractice}>
                    <ArrowLeft size={14} /> Thoát chế độ ôn lại
                  </button>
                  <span>CÂU {practiceIndex + 1} / {practiceQuestions.length}</span>
                </div>
                <div className="study-progress">
                  <i style={{ width: `${((practiceIndex + 1) / practiceQuestions.length) * 100}%` }} />
                </div>
                {currentPracticeQuestion && (
                  <>
                    <div className="review-q-meta">
                      <span>{currentPracticeQuestion.period}</span>
                      <span>·</span>
                      <span>{currentPracticeQuestion.packageName}</span>
                    </div>
                    <h2>{currentPracticeQuestion.prompt}</h2>
                    <div className="study-options">
                      {currentPracticeQuestion.options.map((option, idx) => {
                        const chosen = practiceAnswers[currentPracticeQuestion._id] === idx;
                        return (
                          <button
                            type="button"
                            key={`${currentPracticeQuestion._id}-${idx}`}
                            className={chosen ? "chosen" : ""}
                            onClick={() => setPracticeAnswers((prev) => ({
                              ...prev,
                              [currentPracticeQuestion._id]: idx
                            }))}
                          >
                            <b>{String.fromCharCode(65 + idx)}</b>
                            <span>{option}</span>
                            {chosen && <Check size={17} />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="study-quiz-actions">
                      <button
                        type="button"
                        onClick={() => setPracticeIndex((prev) => Math.max(0, prev - 1))}
                        disabled={practiceIndex === 0}
                      >
                        <ArrowLeft size={15} /> Câu trước
                      </button>
                      {practiceIndex < practiceQuestions.length - 1 ? (
                        <button
                          type="button"
                          className="primary-action"
                          onClick={() => setPracticeIndex((prev) => prev + 1)}
                        >
                          Câu tiếp <ArrowRight size={15} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="primary-action"
                          onClick={submitPractice}
                          disabled={submittingPractice || Object.keys(practiceAnswers).length !== practiceQuestions.length}
                        >
                          {submittingPractice ? "Đang chấm..." : "Nộp bài ôn lại"} <ArrowRight size={15} />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            )
          ) : (
            <div className="mistakes-dashboard">
              <section className="review-summary-grid">
                <article className="summary-card is-pending">
                  <span>Cần ôn lại</span>
                  <strong>{mistakesData?.summary?.pendingCount ?? 0}</strong>
                  <small>Câu chưa trả lời đúng lại</small>
                </article>
                <article className="summary-card is-mastered">
                  <span>Đã khắc phục</span>
                  <strong>{mistakesData?.summary?.masteredCount ?? 0}</strong>
                  <small>Đã làm đúng khi ôn lại</small>
                </article>
                <article className="summary-card is-total">
                  <span>Tổng câu từng sai</span>
                  <strong>{mistakesData?.summary?.totalMistakes ?? 0}</strong>
                  <small>Tổng hợp từ mọi lượt làm bài</small>
                </article>
              </section>

              {pendingMistakes.length > 0 ? (
                <section className="mistakes-section">
                  <div className="mistakes-toolbar">
                    <div>
                      <h2>Danh sách câu hỏi cần ôn lại</h2>
                      <p>Trả lời đúng các câu dưới đây để chuyển chúng sang trạng thái Đã khắc phục.</p>
                    </div>
                    <button
                      type="button"
                      className="review-primary-btn"
                      onClick={() => startPractice(visiblePending)}
                      disabled={!visiblePending.length}
                    >
                      <RotateCcw size={15} /> Luyện lại {visiblePending.length} câu làm sai
                    </button>
                  </div>

                  {mistakePeriods.length > 1 && (
                    <div className="review-period-chips">
                      <button
                        type="button"
                        className={mistakePeriod === "Tất cả thời kỳ" ? "period-chip selected" : "period-chip"}
                        onClick={() => setMistakePeriod("Tất cả thời kỳ")}
                      >
                        Tất cả thời kỳ ({pendingMistakes.length})
                      </button>
                      {mistakePeriods.map((item) => (
                        <button
                          type="button"
                          key={item}
                          className={mistakePeriod === item ? "period-chip selected" : "period-chip"}
                          onClick={() => setMistakePeriod(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mistakes-list">
                    {visiblePending.map((item) => (
                      <article className="mistake-item-card" key={item._id}>
                        <div className="mistake-item-top">
                          <span className="mistake-period">{item.period}</span>
                          <span className="mistake-package">{item.packageName}</span>
                          <span className="mistake-count">Sai {item.wrongCount} lần</span>
                        </div>
                        <h3>{item.prompt}</h3>
                        {Number.isInteger(item.lastSelectedIndex) && item.options[item.lastSelectedIndex] && (
                          <p className="mistake-prev-wrong">
                            <XCircle size={14} /> Lần gần nhất chọn: <strong>{item.options[item.lastSelectedIndex]}</strong>
                          </p>
                        )}
                        <div className="mistake-item-actions">
                          <button
                            type="button"
                            className="review-secondary-btn"
                            onClick={() => startPractice([item])}
                          >
                            Ôn ngay câu này <ArrowRight size={13} />
                          </button>
                          {item.packageId && (
                            <button
                              type="button"
                              className="review-link-btn"
                              onClick={() => onNavigate(`/packages/${encodeURIComponent(item.packageId)}`)}
                            >
                              Mở gói câu hỏi
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ) : (
                <section className="review-empty-card">
                  <CheckCircle2 size={30} />
                  <h2>{mistakesData?.summary?.totalMistakes ? "Tuyệt vời! Em đã khắc phục hết câu làm sai" : "Chưa có câu làm sai nào cần ôn"}</h2>
                  <p>
                    {mistakesData?.summary?.totalMistakes
                      ? "Tất cả những câu trước đây từng làm sai đều đã được em trả lời đúng lại."
                      : "Hãy chinh phục thêm các gói câu hỏi trắc nghiệm hoặc luyện trí nhớ bằng Flashcards nhé!"}
                  </p>
                  <div className="review-empty-actions">
                    <button type="button" className="review-primary-btn" onClick={() => onNavigate("/packages")}>
                      Khám phá gói câu hỏi <ArrowRight size={14} />
                    </button>
                    <button type="button" className="review-secondary-btn" onClick={() => switchTab("flashcards")}>
                      Ôn thẻ ghi nhớ Flashcards
                    </button>
                  </div>
                </section>
              )}

              {masteredMistakes.length > 0 && (
                <section className="mistakes-section mastered-section">
                  <div className="mistakes-toolbar">
                    <div>
                      <h2>Đã khắc phục ({masteredMistakes.length})</h2>
                      <p>Các câu em từng làm sai nhưng đã trả lời đúng lại.</p>
                    </div>
                  </div>
                  <div className="mastered-list">
                    {masteredMistakes.map((item) => (
                      <article className="mastered-item-card" key={item._id}>
                        <div className="mistake-item-top">
                          <span className="mistake-period">{item.period}</span>
                          <span className="mastered-badge"><CheckCircle2 size={12} /> Đã nắm vững</span>
                        </div>
                        <h3>{item.prompt}</h3>
                        <p className="mastered-answer"><Check size={14} /> {item.options[item.answerIndex]}</p>
                        {item.explanation && <p className="mastered-explain">{item.explanation}</p>}
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )
        ) : (
          <div className="flashcards-workspace">
            <section className="flashcards-controls-card">
              <div className="flashcards-filters-row">
                <label className="flashcards-select-wrap">
                  <span>Thời kỳ:</span>
                  <select
                    value={cardPeriod}
                    onChange={(event) => {
                      setCardPeriod(event.target.value);
                      setMaterialFilter("");
                      setCardIndex(0);
                      setFlipped(false);
                    }}
                  >
                    <option value="Tất cả thời kỳ">Tất cả thời kỳ</option>
                    {flashcardsData.periods.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>

                <div className="flashcards-type-chips">
                  {[
                    { id: "all", label: "Tất cả" },
                    { id: "timeline", label: "Mốc thời gian" },
                    { id: "figure", label: "Nhân vật lịch sử" }
                  ].map((option) => (
                    <button
                      type="button"
                      key={option.id}
                      className={cardType === option.id ? "period-chip selected" : "period-chip"}
                      onClick={() => { setCardType(option.id); setCardIndex(0); setFlipped(false); }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {materialFilter && (
                  <button
                    type="button"
                    className="material-filter-chip"
                    onClick={() => { setMaterialFilter(""); setCardIndex(0); setFlipped(false); }}
                  >
                    Chuyên đề: {activeMaterialTitle} ×
                  </button>
                )}
              </div>

              <div className="flashcards-actions-row">
                <label className="flashcards-toggle">
                  <input
                    type="checkbox"
                    checked={onlyUnknown}
                    onChange={(event) => { setOnlyUnknown(event.target.checked); setCardIndex(0); setFlipped(false); }}
                  />
                  <span>Chỉ ôn thẻ chưa thuộc</span>
                </label>

                <div className="flashcards-action-btns">
                  <button type="button" className="review-secondary-btn" onClick={handleShuffle}>
                    <Shuffle size={14} /> Xáo trộn
                  </button>
                  <button type="button" className="review-ghost-btn" onClick={resetCurrentDeck}>
                    <RotateCcw size={14} /> Học lại từ đầu
                  </button>
                </div>
              </div>

              <div className="flashcards-progress-bar">
                <div>
                  <span>Tiến độ bộ thẻ hiện tại</span>
                  <strong>Đã thuộc {deckKnownCount} / {baseFilteredCards.length} thẻ ({deckPercent}%)</strong>
                </div>
                <div className="study-progress"><i style={{ width: `${deckPercent}%` }} /></div>
              </div>
            </section>

            {loadingFlashcards ? (
              <div className="review-loading">Đang tạo bộ thẻ ghi nhớ...</div>
            ) : currentCard ? (
              <section className="flashcard-stage">
                <div className="flashcard-counter">
                  <span>Thẻ {safeCardIndex + 1} / {activeDeck.length}</span>
                  <span>Phím tắt: Space để lật · ← / → để chuyển thẻ</span>
                </div>

                <div
                  className="flashcard-scene"
                  onClick={() => setFlipped((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-label="Lật thẻ ghi nhớ"
                >
                  <div className={`flashcard-card ${flipped ? "is-flipped" : ""}`}>
                    <div className="flashcard-face flashcard-front">
                      <div className="flashcard-face-top">
                        <span className="flashcard-type-pill">{currentCard.typeLabel}</span>
                        <span className="flashcard-period-pill">{currentCard.frontBadge}</span>
                        {knownSet.has(currentCard.id) && (
                          <span className="flashcard-known-pill"><CheckCircle2 size={12} /> Đã thuộc</span>
                        )}
                      </div>
                      <div className="flashcard-face-main">
                        <strong>{currentCard.front}</strong>
                        <p>{currentCard.frontHint}</p>
                      </div>
                      <span className="flashcard-flip-hint">Nhấn vào thẻ hoặc phím Space để xem đáp án</span>
                    </div>

                    <div className="flashcard-face flashcard-back">
                      <div className="flashcard-face-top">
                        <span className="flashcard-type-pill">{currentCard.materialTitle}</span>
                        <span className="flashcard-period-pill">{currentCard.period}</span>
                      </div>
                      <div className="flashcard-face-main">
                        <strong>{currentCard.backTitle}</strong>
                        <p>{currentCard.backDetail}</p>
                      </div>
                      <div className="flashcard-back-links" onClick={(event) => event.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/materials/${encodeURIComponent(currentCard.materialSlug)}`)}
                        >
                          <BookOpen size={13} /> Đọc tài liệu chuyên đề
                        </button>
                        {currentCard.packageId && (
                          <button
                            type="button"
                            onClick={() => onNavigate(`/packages/${encodeURIComponent(currentCard.packageId)}`)}
                          >
                            Làm bài gói này <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flashcard-controls">
                  <button type="button" className="review-ghost-btn" onClick={() => goCard(-1)} disabled={activeDeck.length <= 1}>
                    <ArrowLeft size={15} /> Thẻ trước
                  </button>
                  <div className="flashcard-grade-btns">
                    <button type="button" className="grade-review-btn" onClick={() => markCard(false)}>
                      <RotateCcw size={15} /> Cần ôn lại
                    </button>
                    <button type="button" className="grade-known-btn" onClick={() => markCard(true)}>
                      <CheckCircle2 size={15} /> Đã thuộc
                    </button>
                  </div>
                  <button type="button" className="review-ghost-btn" onClick={() => goCard(1)} disabled={activeDeck.length <= 1}>
                    Thẻ tiếp <ArrowRight size={15} />
                  </button>
                </div>
              </section>
            ) : (
              <section className="review-empty-card">
                <CheckCircle2 size={30} />
                <h2>{onlyUnknown && baseFilteredCards.length > 0 ? "Bạn đã thuộc hết các thẻ trong bộ lọc này!" : "Không có thẻ nào khớp bộ lọc"}</h2>
                <p>Hãy bỏ chọn chế độ chỉ xem thẻ chưa thuộc hoặc chọn Học lại từ đầu để ôn tập tiếp.</p>
                <div className="review-empty-actions">
                  {onlyUnknown && (
                    <button type="button" className="review-primary-btn" onClick={() => setOnlyUnknown(false)}>
                      Xem toàn bộ thẻ
                    </button>
                  )}
                  <button type="button" className="review-secondary-btn" onClick={resetCurrentDeck}>
                    Học lại từ đầu
                  </button>
                </div>
              </section>
            )}
          </div>
        );

  if (embedded) {
    return (
      <div className="review-embedded">
        {error && (
          <div className="study-error" role="alert">
            {error}
            <button onClick={() => setError("")}>Đóng</button>
          </div>
        )}
        {workspaceContent}
      </div>
    );
  }

  return (
    <main className="study-shell review-shell">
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

      <div className="review-page">
        <section className="review-hero">
          <div>
            <span className="review-kicker"><Sparkles size={12} /> TRUNG TÂM CỦNG CỐ KIẾN THỨC</span>
            <h1>Ôn tập & Thẻ ghi nhớ</h1>
            <p>Khắc phục ngay các câu trắc nghiệm từng trả lời sai và ghi nhớ nhanh mốc năm, nhân vật lịch sử qua Flashcards.</p>
          </div>
          <div className="review-tabs" role="tablist" aria-label="Chế độ ôn tập">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mistakes"}
              className={tab === "mistakes" ? "review-tab active" : "review-tab"}
              onClick={() => switchTab("mistakes")}
            >
              <RotateCcw size={15} />
              <span>Ôn lại câu làm sai</span>
              <em>{mistakesData?.summary?.pendingCount ?? 0}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "flashcards"}
              className={tab === "flashcards" ? "review-tab active" : "review-tab"}
              onClick={() => switchTab("flashcards")}
            >
              <Layers size={15} />
              <span>Thẻ ghi nhớ Flashcards</span>
              <em>{flashcardsData.total}</em>
            </button>
          </div>
        </section>

        {workspaceContent}
      </div>

      <footer className="study-footer">
        <a className="footer-brand" href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}>Sử Ký</a>
        <span>© 2026 Sử Ký · Nền tảng học lịch sử Việt Nam tương tác.</span>
        <a href="/materials" onClick={(event) => { event.preventDefault(); onNavigate("/materials"); }}>Tài liệu ôn tập</a>
      </footer>
    </main>
  );
}
