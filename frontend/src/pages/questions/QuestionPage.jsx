import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, Hourglass, Play, RotateCcw, Trophy } from "lucide-react";
import HourglassTimer, { formatClock } from "../../components/HourglassTimer.jsx";
import { api } from "../../lib/api.js";

function getDefaultSeconds(quiz) {
  const configuredLimit = Number(quiz.questionSet?.timeLimit) || 0;
  if (configuredLimit > 0) {
    return configuredLimit <= 30 ? configuredLimit * 60 : Math.round(configuredLimit);
  }
  return Math.min(1800, Math.max(60, quiz.questions.length * 45));
}

export default function QuestionPage({ quiz, user, onBack, onAttemptComplete, onOpenMistakeReview }) {
  const defaultSeconds = useMemo(() => getDefaultSeconds(quiz), [quiz]);
  const presets = useMemo(() => ([
    { id: "fast", label: "Nhanh", seconds: Math.max(30, quiz.questions.length * 25) },
    { id: "standard", label: "Tiêu chuẩn", seconds: defaultSeconds },
    { id: "relaxed", label: "Thư thả", seconds: Math.min(2400, Math.max(120, quiz.questions.length * 90)) }
  ]), [quiz.questions.length, defaultSeconds]);

  const [answers, setAnswers] = useState({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [presetId, setPresetId] = useState("standard");
  const [totalSeconds, setTotalSeconds] = useState(defaultSeconds);
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [isPaused, setIsPaused] = useState(false);
  const [flipKey, setFlipKey] = useState(0);
  const [wasTimedOut, setWasTimedOut] = useState(false);

  const autoSubmittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const question = quiz.questions[questionIndex];
  const answeredCount = Object.keys(answers).length;
  const canChangePreset = answeredCount === 0 && !result && !busy;

  useEffect(() => {
    if (result || isPaused || busy || secondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [result, isPaused, busy, secondsLeft]);

  async function submitQuiz({ timedOut = false } = {}) {
    setBusy(true);
    setError("");
    const currentAnswers = answersRef.current;
    const elapsed = timedOut ? totalSeconds : Math.max(1, totalSeconds - secondsLeft);
    try {
      const review = await api("/question-set-attempts", {
        method: "POST",
        body: JSON.stringify({
          questionSetId: quiz.questionSet._id,
          studentName: user.name,
          timeSpent: elapsed,
          timedOut,
          answers: quiz.questions.map((item) => ({
            questionId: item._id,
            selectedIndex: Number.isInteger(currentAnswers[item._id]) ? currentAnswers[item._id] : -1
          }))
        })
      });
      setResult(review);
      await onAttemptComplete();
    } catch (submitError) {
      if (timedOut) autoSubmittedRef.current = false;
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (secondsLeft === 0 && !result && !busy && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      setWasTimedOut(true);
      submitQuiz({ timedOut: true });
    }
  }, [secondsLeft, result, busy]);

  function handleSelectPreset(nextPreset) {
    if (!canChangePreset || !nextPreset) return;
    setPresetId(nextPreset.id);
    setTotalSeconds(nextPreset.seconds);
    setSecondsLeft(nextPreset.seconds);
    setIsPaused(false);
    setWasTimedOut(false);
    autoSubmittedRef.current = false;
    setFlipKey((value) => value + 1);
  }

  return <section className="study-content">
    <button className="study-back" onClick={onBack}><ArrowLeft size={16} /> Quay lại gói câu hỏi</button>
    {error && <div className="study-error" role="alert">{error}<button onClick={() => setError("")}>Đóng</button></div>}
    {!result ? <>
      <div className="study-title"><span>{quiz.lesson.period}</span><h1>{quiz.lesson.title}</h1><p>{quiz.lesson.summary}</p></div>
      <section className="study-quiz">
        <HourglassTimer
          totalSeconds={totalSeconds}
          secondsLeft={secondsLeft}
          isPaused={isPaused}
          isFinished={Boolean(result)}
          flipKey={flipKey}
          onTogglePause={() => setIsPaused((value) => !value)}
          presets={presets}
          activePresetId={presetId}
          onSelectPreset={handleSelectPreset}
          canChangePreset={canChangePreset}
        />

        {wasTimedOut && busy && (
          <div className="quiz-timeout-banner" role="status">
            <AlertTriangle size={15} /> Hết giờ! Hệ thống đang tự động nộp bài làm của em...
          </div>
        )}

        <div className="study-question-meta">
          CÂU {questionIndex + 1} / {quiz.questions.length}
          <span><Clock3 size={15} /> Đã trả lời {answeredCount}/{quiz.questions.length}</span>
        </div>
        <div className="study-progress"><i style={{ width: `${((questionIndex + 1) / quiz.questions.length) * 100}%` }} /></div>

        <div className="quiz-pause-wrap">
          {isPaused && (
            <div className="quiz-pause-overlay" role="dialog" aria-label="Tạm dừng làm bài">
              <div className="quiz-pause-box">
                <Hourglass size={24} color="#4939e8" />
                <strong>Đồng hồ cát đang tạm dừng</strong>
                <span>Nhấn tiếp tục để quay lại trả lời câu hỏi.</span>
                <button type="button" className="primary-action" onClick={() => setIsPaused(false)}>
                  <Play size={14} /> Tiếp tục làm bài
                </button>
              </div>
            </div>
          )}

          <h2>{question?.prompt}</h2>
          <div className="study-options">{question?.options.map((option, index) => <button className={answers[question._id] === index ? "chosen" : ""} key={option} disabled={isPaused || busy} onClick={() => setAnswers((previous) => ({ ...previous, [question._id]: index }))}><b>{String.fromCharCode(65 + index)}</b>{option}{answers[question._id] === index && <Check size={17} />}</button>)}</div>
          <div className="study-quiz-actions">
            <button onClick={() => setQuestionIndex((value) => Math.max(0, value - 1))} disabled={questionIndex === 0 || isPaused || busy}><ArrowLeft size={16} /> Câu trước</button>
            {questionIndex < quiz.questions.length - 1 ? <button className="primary-action" onClick={() => setQuestionIndex((value) => value + 1)} disabled={isPaused || busy}>Câu tiếp <ArrowRight size={16} /></button> : <button className="primary-action" onClick={() => submitQuiz({ timedOut: false })} disabled={busy || isPaused || answeredCount !== quiz.questions.length}>{busy ? "Đang chấm..." : "Nộp bài"} <ArrowRight size={16} /></button>}
          </div>
        </div>
      </section>
    </> : <section className="study-result">
      <span className="result-trophy"><Trophy size={28} /></span>
      <span className="study-overline">KẾT QUẢ ÔN TẬP</span>
      <h1>{result.score}/{result.totalQuestions} câu đúng</h1>
      <p>{quiz.lesson.title}</p>
      <div className="result-time-pill">
        <Hourglass size={13} />
        <span>Thời gian làm bài: {formatClock(result.timeSpent)} / {formatClock(totalSeconds)}</span>
        {(result.timedOut || wasTimedOut) && <em>Hết giờ · Tự động nộp</em>}
      </div>
      <div className="answer-review">{result.review.map((item, index) => <article key={`${item.prompt}-${index}`}><h3><span>{index + 1}.</span> {item.prompt}</h3><p className="correct-answer"><CheckCircle2 size={16} /> {item.options[item.answerIndex]}</p>{item.selectedIndex !== item.answerIndex && <p className="wrong-answer">{item.selectedIndex >= 0 ? `Em chọn: ${item.options[item.selectedIndex]}` : "Chưa trả lời (hết giờ)"}</p>}<p className="explanation">{item.explanation}</p></article>)}</div>
      <div className="study-result-actions">
        <button className="primary-action" onClick={onBack}>Về gói câu hỏi <ArrowRight size={16} /></button>
        {result.wrongAnswers > 0 && onOpenMistakeReview && (
          <button className="study-back" style={{ marginBottom: 0 }} onClick={onOpenMistakeReview}><RotateCcw size={15} /> Ôn lại câu làm sai</button>
        )}
      </div>
    </section>}
  </section>;
}
