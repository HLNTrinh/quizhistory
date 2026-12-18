import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Award, Check, CheckCircle2, Clock3,
  Crown, Flame, Gamepad2, Heart, Hourglass, Layers, LogOut, Play, RotateCcw,
  Shuffle, Sparkles, Timer, Trophy, XCircle, Zap
} from "lucide-react";
import BrandMark from "../../components/BrandMark.jsx";
import HourglassTimer, { formatClock } from "../../components/HourglassTimer.jsx";
import UserAvatar from "../../components/UserAvatar.jsx";
import { api } from "../../lib/api.js";
import "./StudyHomePage.css";
import "./GamePage.css";

const MODE_LABELS = {
  blitz: "Đấu trường Tốc độ",
  match: "Ghép Đôi Sử Ký",
  timeline: "Dòng Chảy Thời Gian"
};

const MATCH_LEVELS = [
  { pairs: 4, seconds: 90, label: "4 cặp (90s)" },
  { pairs: 6, seconds: 120, label: "6 cặp (120s)" },
  { pairs: 8, seconds: 150, label: "8 cặp (150s)" }
];

const TIMELINE_TOTAL_ROUNDS = 3;
const TIMELINE_CARDS_PER_ROUND = 5;

function shuffleList(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTimelineRound(allEvents, usedIds) {
  if (allEvents.length < 2) return [];
  const unused = shuffleList(allEvents.filter((item) => !usedIds.has(item.id)));
  const fallback = shuffleList(allEvents.filter((item) => usedIds.has(item.id)));
  const pool = [...unused, ...fallback];

  const picked = [];
  const pickedYears = new Set();
  for (const item of pool) {
    if (!pickedYears.has(item.sortYear)) {
      pickedYears.add(item.sortYear);
      picked.push(item);
      if (picked.length === Math.min(TIMELINE_CARDS_PER_ROUND, allEvents.length)) break;
    }
  }

  const sortedIds = [...picked]
    .sort((a, b) => a.sortYear - b.sortYear)
    .map((item) => item.id)
    .join("|");

  let scrambled = shuffleList(picked);
  let tries = 0;
  while (scrambled.map((item) => item.id).join("|") === sortedIds && tries < 10) {
    scrambled = shuffleList(picked);
    tries += 1;
  }
  if (scrambled.length >= 2 && scrambled.map((item) => item.id).join("|") === sortedIds) {
    [scrambled[0], scrambled[1]] = [scrambled[1], scrambled[0]];
  }
  return scrambled;
}

export default function GamePage({ user, onLogout, onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gameData, setGameData] = useState(null);
  const [activeMode, setActiveMode] = useState("lobby");
  const [hofTab, setHofTab] = useState("blitz");
  const [savingScore, setSavingScore] = useState(false);

  // --- Shared summary state ---
  const [summary, setSummary] = useState(null);

  // --- Mode 1: Blitz state ---
  const [blitzQueue, setBlitzQueue] = useState([]);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzMaxCombo, setBlitzMaxCombo] = useState(0);
  const [blitzHearts, setBlitzHearts] = useState(3);
  const [blitzCorrect, setBlitzCorrect] = useState(0);
  const [blitzTotal, setBlitzTotal] = useState(0);
  const [blitzSecondsLeft, setBlitzSecondsLeft] = useState(60);
  const [blitzTotalSeconds, setBlitzTotalSeconds] = useState(60);
  const [blitzPaused, setBlitzPaused] = useState(false);
  const [blitzFlipKey, setBlitzFlipKey] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState(null); // { chosenIndex, isCorrect, gain, bonusTime }
  const [blitzHiddenOpts, setBlitzHiddenOpts] = useState([]);
  const [blitzUsed5050, setBlitzUsed5050] = useState(false);
  const [blitzUsedExtraTime, setBlitzUsedExtraTime] = useState(false);
  const [blitzUsedSkip, setBlitzUsedSkip] = useState(false);

  // --- Mode 2: Memory Match state ---
  const [matchLevel, setMatchLevel] = useState(MATCH_LEVELS[1]);
  const [matchCards, setMatchCards] = useState([]);
  const [matchFlippedIds, setMatchFlippedIds] = useState([]);
  const [matchMatchedIds, setMatchMatchedIds] = useState([]);
  const [matchMismatchIds, setMatchMismatchIds] = useState([]);
  const [matchScore, setMatchScore] = useState(0);
  const [matchCombo, setMatchCombo] = useState(0);
  const [matchMaxCombo, setMatchMaxCombo] = useState(0);
  const [matchMoves, setMatchMoves] = useState(0);
  const [matchSecondsLeft, setMatchSecondsLeft] = useState(120);
  const [matchTotalSeconds, setMatchTotalSeconds] = useState(120);
  const [matchPaused, setMatchPaused] = useState(false);
  const [matchFact, setMatchFact] = useState(null);

  // --- Mode 3: Timeline Sorter state ---
  const [tlRound, setTlRound] = useState(1);
  const [tlEvents, setTlEvents] = useState([]);
  const [tlSelectedSlot, setTlSelectedSlot] = useState(null);
  const [tlChecked, setTlChecked] = useState(false);
  const [tlRoundResult, setTlRoundResult] = useState(null);
  const [tlScore, setTlScore] = useState(0);
  const [tlCorrectSlots, setTlCorrectSlots] = useState(0);
  const [tlTotalSlots, setTlTotalSlots] = useState(0);
  const [tlStartedAt, setTlStartedAt] = useState(0);

  const timeoutsRef = useRef([]);
  const usedTimelineIdsRef = useRef(new Set());
  const finishedRef = useRef(false);

  const blitzStateRef = useRef({});
  blitzStateRef.current = {
    score: blitzScore,
    combo: blitzCombo,
    maxCombo: blitzMaxCombo,
    hearts: blitzHearts,
    correct: blitzCorrect,
    total: blitzTotal,
    secondsLeft: blitzSecondsLeft,
    totalSeconds: blitzTotalSeconds
  };

  const matchStateRef = useRef({});
  matchStateRef.current = {
    score: matchScore,
    combo: matchCombo,
    maxCombo: matchMaxCombo,
    matchedCount: matchMatchedIds.length / 2,
    pairCount: matchCards.length / 2,
    secondsLeft: matchSecondsLeft,
    totalSeconds: matchTotalSeconds
  };

  function clearAllTimeouts() {
    for (const id of timeoutsRef.current) {
      window.clearTimeout(id);
    }
    timeoutsRef.current = [];
  }

  function scheduleTimeout(fn, delayMs) {
    const id = window.setTimeout(fn, delayMs);
    timeoutsRef.current.push(id);
    return id;
  }

  useEffect(() => {
    api("/game/data")
      .then(setGameData)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));

    return () => clearAllTimeouts();
  }, []);

  async function saveScoreToServer({ mode, score, maxCombo, correctCount, totalCount, timeSpent }) {
    setSavingScore(true);
    try {
      const response = await api("/game/scores", {
        method: "POST",
        body: JSON.stringify({
          mode,
          score: Math.max(0, Math.round(score)),
          maxCombo: Math.max(0, Math.round(maxCombo)),
          correctCount: Math.max(0, Math.round(correctCount)),
          totalCount: Math.max(0, Math.round(totalCount)),
          timeSpent: Math.max(0, Math.round(timeSpent))
        })
      });
      setGameData((previous) => (previous ? {
        ...previous,
        personalBest: response.personalBest,
        topScores: {
          ...previous.topScores,
          [mode]: response.modeTop
        }
      } : previous));
      setSummary((previous) => (previous ? { ...previous, isNewRecord: response.isNewRecord } : previous));
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingScore(false);
    }
  }

  function returnToLobby() {
    clearAllTimeouts();
    finishedRef.current = false;
    setSummary(null);
    setActiveMode("lobby");
  }

  // ==================== MODE 1: BLITZ ====================
  function startBlitz() {
    if (!gameData?.blitzQuestions?.length) {
      setError("Chưa có dữ liệu câu hỏi cho chế độ Tốc độ.");
      return;
    }
    clearAllTimeouts();
    finishedRef.current = false;
    setSummary(null);
    setBlitzQueue(shuffleList(gameData.blitzQuestions));
    setBlitzIdx(0);
    setBlitzScore(0);
    setBlitzCombo(0);
    setBlitzMaxCombo(0);
    setBlitzHearts(3);
    setBlitzCorrect(0);
    setBlitzTotal(0);
    setBlitzTotalSeconds(60);
    setBlitzSecondsLeft(60);
    setBlitzPaused(false);
    setBlitzFlipKey((k) => k + 1);
    setBlitzFeedback(null);
    setBlitzHiddenOpts([]);
    setBlitzUsed5050(false);
    setBlitzUsedExtraTime(false);
    setBlitzUsedSkip(false);
    setActiveMode("blitz");
  }

  function finishBlitz(reason) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearAllTimeouts();
    const st = blitzStateRef.current;
    const elapsed = Math.max(1, st.totalSeconds - st.secondsLeft);
    setSummary({
      mode: "blitz",
      reason,
      score: st.score,
      maxCombo: st.maxCombo,
      correctCount: st.correct,
      totalCount: st.total,
      timeSpent: elapsed,
      isNewRecord: false
    });
    setHofTab("blitz");
    saveScoreToServer({
      mode: "blitz",
      score: st.score,
      maxCombo: st.maxCombo,
      correctCount: st.correct,
      totalCount: st.total,
      timeSpent: elapsed
    });
  }

  useEffect(() => {
    if (activeMode !== "blitz" || summary || blitzPaused || blitzSecondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setBlitzSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeMode, summary, blitzPaused, blitzSecondsLeft]);

  useEffect(() => {
    if (activeMode === "blitz" && !summary && blitzSecondsLeft === 0) {
      finishBlitz("Hết thời gian đồng hồ cát");
    }
  }, [activeMode, summary, blitzSecondsLeft]);

  function handleBlitzAnswer(chosenIndex) {
    if (blitzPaused || blitzFeedback || summary) return;
    const currentQ = blitzQueue[blitzIdx];
    if (!currentQ) return;

    const isCorrect = chosenIndex === currentQ.answerIndex;
    const nextTotal = blitzTotal + 1;
    setBlitzTotal(nextTotal);

    if (isCorrect) {
      const nextCombo = blitzCombo + 1;
      const nextMaxCombo = Math.max(blitzMaxCombo, nextCombo);
      const multiplier = Math.min(4, 1 + Math.floor((nextCombo - 1) / 2));
      const gain = 100 * multiplier;
      const bonusTime = nextCombo % 3 === 0 ? 3 : 0;

      const nextScore = blitzScore + gain;
      const nextCorrect = blitzCorrect + 1;
      setBlitzScore(nextScore);
      setBlitzCombo(nextCombo);
      setBlitzMaxCombo(nextMaxCombo);
      setBlitzCorrect(nextCorrect);
      if (bonusTime > 0) {
        setBlitzSecondsLeft((prev) => prev + bonusTime);
        setBlitzTotalSeconds((prev) => prev + bonusTime);
      }
      setBlitzFeedback({ chosenIndex, isCorrect: true, gain, bonusTime });

      blitzStateRef.current = {
        ...blitzStateRef.current,
        score: nextScore,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        correct: nextCorrect,
        total: nextTotal
      };

      scheduleTimeout(() => {
        setBlitzFeedback(null);
        setBlitzHiddenOpts([]);
        if (blitzIdx + 1 >= blitzQueue.length) {
          finishBlitz("Đã chinh phục toàn bộ bộ câu hỏi!");
        } else {
          setBlitzIdx((idx) => idx + 1);
        }
      }, 750);
    } else {
      const nextHearts = Math.max(0, blitzHearts - 1);
      setBlitzCombo(0);
      setBlitzHearts(nextHearts);
      setBlitzFeedback({ chosenIndex, isCorrect: false, gain: 0, bonusTime: 0 });

      blitzStateRef.current = {
        ...blitzStateRef.current,
        combo: 0,
        hearts: nextHearts,
        total: nextTotal
      };

      scheduleTimeout(() => {
        setBlitzFeedback(null);
        setBlitzHiddenOpts([]);
        if (nextHearts === 0) {
          finishBlitz("Hết mạng thử thách");
        } else if (blitzIdx + 1 >= blitzQueue.length) {
          finishBlitz("Đã hoàn thành lượt câu hỏi");
        } else {
          setBlitzIdx((idx) => idx + 1);
        }
      }, 1050);
    }
  }

  function handleBlitz5050() {
    if (blitzUsed5050 || blitzPaused || blitzFeedback || summary) return;
    const currentQ = blitzQueue[blitzIdx];
    if (!currentQ) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQ.answerIndex);
    const toHide = shuffleList(wrongIndices).slice(0, 2);
    setBlitzHiddenOpts(toHide);
    setBlitzUsed5050(true);
  }

  function handleBlitzExtraTime() {
    if (blitzUsedExtraTime || blitzPaused || summary) return;
    setBlitzUsedExtraTime(true);
    setBlitzSecondsLeft((prev) => prev + 10);
    setBlitzTotalSeconds((prev) => prev + 10);
    setBlitzFlipKey((k) => k + 1);
  }

  function handleBlitzSkip() {
    if (blitzUsedSkip || blitzPaused || blitzFeedback || summary) return;
    setBlitzUsedSkip(true);
    setBlitzHiddenOpts([]);
    if (blitzIdx + 1 >= blitzQueue.length) {
      finishBlitz("Đã hoàn thành lượt câu hỏi");
    } else {
      setBlitzIdx((idx) => idx + 1);
    }
  }

  // ==================== MODE 2: MEMORY MATCH ====================
  function startMatch(level = matchLevel) {
    const allPairs = gameData?.matchPairs || [];
    if (allPairs.length < 4) {
      setError("Chưa đủ cặp dữ liệu lịch sử để chơi Ghép đôi.");
      return;
    }
    clearAllTimeouts();
    finishedRef.current = false;
    setSummary(null);
    setMatchLevel(level);

    const count = Math.min(level.pairs, allPairs.length);
    const chosenPairs = shuffleList(allPairs).slice(0, count);
    const deck = [];
    for (const pair of chosenPairs) {
      deck.push({
        cardId: `${pair.id}-L`,
        pairId: pair.id,
        badge: pair.leftLabel,
        text: pair.left,
        side: "left",
        pair
      });
      deck.push({
        cardId: `${pair.id}-R`,
        pairId: pair.id,
        badge: pair.rightLabel,
        text: pair.right,
        side: "right",
        pair
      });
    }

    setMatchCards(shuffleList(deck));
    setMatchFlippedIds([]);
    setMatchMatchedIds([]);
    setMatchMismatchIds([]);
    setMatchScore(0);
    setMatchCombo(0);
    setMatchMaxCombo(0);
    setMatchMoves(0);
    setMatchTotalSeconds(level.seconds);
    setMatchSecondsLeft(level.seconds);
    setMatchPaused(false);
    setMatchFact(null);
    setActiveMode("match");
  }

  function finishMatch(reason, bonusScore = 0) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearAllTimeouts();
    const st = matchStateRef.current;
    const totalScore = st.score + bonusScore;
    const elapsed = Math.max(1, st.totalSeconds - st.secondsLeft);

    setMatchScore(totalScore);
    setSummary({
      mode: "match",
      reason,
      score: totalScore,
      bonusScore,
      maxCombo: st.maxCombo,
      correctCount: st.matchedCount,
      totalCount: st.pairCount,
      timeSpent: elapsed,
      isNewRecord: false
    });
    setHofTab("match");
    saveScoreToServer({
      mode: "match",
      score: totalScore,
      maxCombo: st.maxCombo,
      correctCount: st.matchedCount,
      totalCount: st.pairCount,
      timeSpent: elapsed
    });
  }

  useEffect(() => {
    if (activeMode !== "match" || summary || matchPaused || matchSecondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setMatchSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeMode, summary, matchPaused, matchSecondsLeft]);

  useEffect(() => {
    if (activeMode === "match" && !summary && matchSecondsLeft === 0) {
      finishMatch("Hết thời gian ghép đôi", 0);
    }
  }, [activeMode, summary, matchSecondsLeft]);

  function handleCardClick(card) {
    if (
      matchPaused ||
      summary ||
      matchMismatchIds.length > 0 ||
      matchFlippedIds.length >= 2 ||
      matchFlippedIds.includes(card.cardId) ||
      matchMatchedIds.includes(card.cardId)
    ) {
      return;
    }

    const nextFlipped = [...matchFlippedIds, card.cardId];
    setMatchFlippedIds(nextFlipped);

    if (nextFlipped.length < 2) return;

    setMatchMoves((m) => m + 1);
    const firstCard = matchCards.find((item) => item.cardId === nextFlipped[0]);
    const secondCard = card;

    if (firstCard && firstCard.pairId === secondCard.pairId) {
      const nextMatched = [...matchMatchedIds, firstCard.cardId, secondCard.cardId];
      const nextCombo = matchCombo + 1;
      const nextMaxCombo = Math.max(matchMaxCombo, nextCombo);
      const gain = 150 * Math.min(4, nextCombo);
      const nextScore = matchScore + gain;

      setMatchMatchedIds(nextMatched);
      setMatchFlippedIds([]);
      setMatchCombo(nextCombo);
      setMatchMaxCombo(nextMaxCombo);
      setMatchScore(nextScore);
      setMatchFact({
        title: `${firstCard.pair.left} — ${firstCard.pair.right}`,
        detail: firstCard.pair.detail || firstCard.pair.period,
        gain
      });

      matchStateRef.current = {
        ...matchStateRef.current,
        score: nextScore,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        matchedCount: nextMatched.length / 2
      };

      if (nextMatched.length === matchCards.length) {
        const timeBonus = matchSecondsLeft * 5;
        scheduleTimeout(() => {
          finishMatch("Hoàn thành xuất sắc tất cả cặp thẻ!", timeBonus);
        }, 550);
      }
    } else {
      setMatchCombo(0);
      setMatchMismatchIds(nextFlipped);
      matchStateRef.current = { ...matchStateRef.current, combo: 0 };
      scheduleTimeout(() => {
        setMatchFlippedIds([]);
        setMatchMismatchIds([]);
      }, 750);
    }
  }

  // ==================== MODE 3: TIMELINE SORTER ====================
  function startTimeline() {
    const allEvents = gameData?.timelineEvents || [];
    if (allEvents.length < 4) {
      setError("Chưa đủ sự kiện lịch sử có mốc năm để chơi Dòng thời gian.");
      return;
    }
    clearAllTimeouts();
    finishedRef.current = false;
    usedTimelineIdsRef.current = new Set();
    setSummary(null);

    const firstRound = buildTimelineRound(allEvents, usedTimelineIdsRef.current);
    for (const ev of firstRound) usedTimelineIdsRef.current.add(ev.id);

    setTlRound(1);
    setTlEvents(firstRound);
    setTlSelectedSlot(null);
    setTlChecked(false);
    setTlRoundResult(null);
    setTlScore(0);
    setTlCorrectSlots(0);
    setTlTotalSlots(0);
    setTlStartedAt(Date.now());
    setActiveMode("timeline");
  }

  function swapTimelineSlots(idxA, idxB) {
    if (tlChecked || idxA === idxB || idxA < 0 || idxB < 0 || idxA >= tlEvents.length || idxB >= tlEvents.length) {
      return;
    }
    setTlEvents((prev) => {
      const next = [...prev];
      [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
      return next;
    });
    setTlSelectedSlot(null);
  }

  function handleTimelineCardClick(slotIndex) {
    if (tlChecked) return;
    if (tlSelectedSlot === null) {
      setTlSelectedSlot(slotIndex);
    } else if (tlSelectedSlot === slotIndex) {
      setTlSelectedSlot(null);
    } else {
      swapTimelineSlots(tlSelectedSlot, slotIndex);
    }
  }

  function checkTimelineRound() {
    if (tlChecked || !tlEvents.length) return;
    const sortedTruth = [...tlEvents].sort((a, b) => a.sortYear - b.sortYear);
    const slotFlags = tlEvents.map((item, idx) => item.id === sortedTruth[idx].id);
    const exactCount = slotFlags.filter(Boolean).length;
    const isPerfect = exactCount === tlEvents.length;
    const roundPoints = exactCount * 200 + (isPerfect ? 300 : 0);

    const nextScore = tlScore + roundPoints;
    const nextCorrect = tlCorrectSlots + exactCount;
    const nextTotal = tlTotalSlots + tlEvents.length;

    setTlChecked(true);
    setTlSelectedSlot(null);
    setTlScore(nextScore);
    setTlCorrectSlots(nextCorrect);
    setTlTotalSlots(nextTotal);
    setTlRoundResult({
      slotFlags,
      sortedTruth,
      exactCount,
      isPerfect,
      roundPoints
    });

    if (tlRound >= TIMELINE_TOTAL_ROUNDS) {
      const elapsed = Math.max(1, Math.round((Date.now() - tlStartedAt) / 1000));
      saveScoreToServer({
        mode: "timeline",
        score: nextScore,
        maxCombo: nextCorrect,
        correctCount: nextCorrect,
        totalCount: nextTotal,
        timeSpent: elapsed
      });
    }
  }

  function advanceTimelineRound() {
    if (tlRound >= TIMELINE_TOTAL_ROUNDS) {
      const elapsed = Math.max(1, Math.round((Date.now() - tlStartedAt) / 1000));
      setSummary({
        mode: "timeline",
        reason: "Đã hoàn thành 3 vòng Dòng Chảy Thời Gian",
        score: tlScore,
        maxCombo: tlCorrectSlots,
        correctCount: tlCorrectSlots,
        totalCount: tlTotalSlots,
        timeSpent: elapsed,
        isNewRecord: false
      });
      setHofTab("timeline");
      return;
    }

    const nextRound = buildTimelineRound(gameData?.timelineEvents || [], usedTimelineIdsRef.current);
    for (const ev of nextRound) usedTimelineIdsRef.current.add(ev.id);

    setTlRound((r) => r + 1);
    setTlEvents(nextRound);
    setTlSelectedSlot(null);
    setTlChecked(false);
    setTlRoundResult(null);
  }

  const currentBlitzQ = blitzQueue[blitzIdx];
  const blitzMultiplier = Math.min(4, 1 + Math.floor(Math.max(0, blitzCombo - 1) / 2));
  const hofList = useMemo(() => gameData?.topScores?.[hofTab] || [], [gameData, hofTab]);
  const currentUserId = user._id || user.id;

  return (
    <main className="study-shell game-shell">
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
          <a href="/app" onClick={(event) => { event.preventDefault(); onNavigate("/app"); }}>Hành trình</a>
          <a href="/packages" onClick={(event) => { event.preventDefault(); onNavigate("/packages"); }}>Khám phá</a>
          <a href="/materials" onClick={(event) => { event.preventDefault(); onNavigate("/materials"); }}>Tài liệu</a>
          <a className="study-nav-active" href="/game" onClick={(event) => { event.preventDefault(); onNavigate("/game"); }}><Gamepad2 size={13} /> Trò chơi</a>
          <a href="/leaderboard" onClick={(event) => { event.preventDefault(); onNavigate("/leaderboard"); }}>Bảng xếp hạng</a>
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

      <div className="game-arena">
        {loading ? (
          <div className="study-loading">Đang chuẩn bị đấu trường trò chơi lịch sử...</div>
        ) : activeMode === "lobby" ? (
          <>
            <section className="game-hero">
              <div className="game-hero-copy">
                <span className="game-kicker"><Gamepad2 size={12} /> ĐẤU TRƯỜNG SỬ HỌC</span>
                <h1>Vừa chơi vừa chinh phục lịch sử</h1>
                <p>Rèn phản xạ nhanh, trí nhớ mốc năm – nhân vật và tư duy dòng thời gian qua 3 mini-game tương tác lấy dữ liệu trực tiếp từ kho kiến thức Sử Ký.</p>
              </div>
              <div className="game-best-grid">
                <article>
                  <span>Tốc độ</span>
                  <strong>{(gameData?.personalBest?.blitz || 0).toLocaleString("vi-VN")}</strong>
                  <small>Kỷ lục của bạn</small>
                </article>
                <article>
                  <span>Ghép đôi</span>
                  <strong>{(gameData?.personalBest?.match || 0).toLocaleString("vi-VN")}</strong>
                  <small>Kỷ lục của bạn</small>
                </article>
                <article>
                  <span>Dòng thời gian</span>
                  <strong>{(gameData?.personalBest?.timeline || 0).toLocaleString("vi-VN")}</strong>
                  <small>Kỷ lục của bạn</small>
                </article>
              </div>
            </section>

            <section className="game-modes-grid" aria-label="Chọn chế độ trò chơi">
              <article className="game-mode-card mode-blitz">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-blitz.jpg" alt="Cột cờ Hà Nội - Đấu trường Tốc độ" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Zap size={17} /></span>
                    <span className="mode-badge">60 GIÂY · 3 MẠNG</span>
                  </div>
                </div>
                <div className="mode-card-body">
                  <h2>Đấu trường Tốc độ</h2>
                  <p>Trả lời nhanh trắc nghiệm dưới áp lực đồng hồ cát. Duy trì chuỗi đúng để nhân hệ số điểm x4 và nhận thêm giây thưởng.</p>
                  <ul className="mode-perks">
                    <li><Flame size={12} /> Combo liên hoàn x1 → x4</li>
                    <li><Timer size={12} /> Trợ giúp 50/50, +10 giây & Bỏ qua</li>
                  </ul>
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.blitz || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={startBlitz} disabled={!gameData?.blitzQuestions?.length}>
                      <Play size={13} /> Chơi ngay
                    </button>
                  </div>
                </div>
              </article>

              <article className="game-mode-card mode-match">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-match.jpg" alt="Cầu Thê Húc - Ghép Đôi Sử Ký" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Layers size={17} /></span>
                    <span className="mode-badge">LẬT THẺ 3D</span>
                  </div>
                </div>
                <div className="mode-card-body">
                  <h2>Ghép Đôi Sử Ký</h2>
                  <p>Lật mở và ghép đúng các cặp Mốc năm – Sự kiện, Nhân vật – Vai trò trong thời gian ngắn nhất để giành thưởng tốc độ.</p>
                  <ul className="mode-perks">
                    <li><Sparkles size={12} /> 3 cấp độ: 4, 6 hoặc 8 cặp thẻ</li>
                    <li><Award size={12} /> Hiện sự thật lịch sử mỗi lần ghép đúng</li>
                  </ul>
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.match || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={() => startMatch(MATCH_LEVELS[1])} disabled={(gameData?.matchPairs?.length || 0) < 4}>
                      <Play size={13} /> Chơi ngay
                    </button>
                  </div>
                </div>
              </article>

              <article className="game-mode-card mode-timeline">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-timeline.jpg" alt="Tháp Rùa Hồ Hoàn Kiếm - Dòng Chảy Thời Gian" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Hourglass size={17} /></span>
                    <span className="mode-badge">3 VÒNG ĐẤU</span>
                  </div>
                </div>
                <div className="mode-card-body">
                  <h2>Dòng Chảy Thời Gian</h2>
                  <p>Sắp xếp 5 sự kiện lịch sử theo đúng thứ tự từ xưa đến nay qua 3 vòng đấu để ghi điểm tối đa.</p>
                  <ul className="mode-perks">
                    <li><Shuffle size={12} /> Đổi vị trí nhanh bằng nút ↑↓ hoặc nhấn chọn</li>
                    <li><Crown size={12} /> Thưởng +300 điểm khi xếp đúng cả 5 mốc</li>
                  </ul>
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.timeline || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={startTimeline} disabled={(gameData?.timelineEvents?.length || 0) < 4}>
                      <Play size={13} /> Chơi ngay
                    </button>
                  </div>
                </div>
              </article>
            </section>

            <section className="game-hof-card">
              <div className="game-hof-head">
                <div>
                  <span className="hof-eyebrow"><Trophy size={13} /> BẢNG VÀNG TRÒ CHƠI</span>
                  <h2>Top cao thủ Sử Ký</h2>
                </div>
                <div className="hof-tabs" role="tablist" aria-label="Bảng xếp hạng theo trò chơi">
                  {Object.entries(MODE_LABELS).map(([key, label]) => (
                    <button
                      type="button"
                      key={key}
                      role="tab"
                      aria-selected={hofTab === key}
                      className={hofTab === key ? "hof-tab active" : "hof-tab"}
                      onClick={() => setHofTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {hofList.length > 0 ? (
                <div className="hof-list">
                  {hofList.map((entry, idx) => {
                    const isOwn = String(entry.userId) === String(currentUserId);
                    return (
                      <article className={`hof-row${isOwn ? " is-own" : ""}`} key={`${entry.userId}-${idx}`}>
                        <span className={`hof-rank rank-${idx + 1}`}>#{idx + 1}</span>
                        <UserAvatar name={entry.name} avatar={entry.avatar} className="hof-avatar" initialsMode="pair" />
                        <div className="hof-person">
                          <strong>{entry.name} {isOwn && <em>Bạn</em>}</strong>
                          <small>{hofTab === "timeline" ? `Chuẩn ${entry.maxCombo} mốc` : `Combo tối đa x${Math.max(1, entry.maxCombo)}`}</small>
                        </div>
                        <span className="hof-score">{Number(entry.score || 0).toLocaleString("vi-VN")} <small>điểm</small></span>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="hof-empty">
                  <Trophy size={18} /> Chưa có điểm nào ở chế độ {MODE_LABELS[hofTab]}. Hãy là người đầu tiên lập kỷ lục!
                </div>
              )}
            </section>
          </>
        ) : summary ? (
          <section className="game-summary-card">
            <span className="summary-trophy"><Trophy size={26} /></span>
            {summary.isNewRecord && (
              <span className="summary-record-badge"><Crown size={12} /> KỶ LỤC MỚI CỦA BẠN!</span>
            )}
            <span className="summary-mode">{MODE_LABELS[summary.mode]}</span>
            <h1>{summary.score.toLocaleString("vi-VN")} điểm</h1>
            <p className="summary-reason">{summary.reason}</p>

            <div className="summary-stats">
              <article>
                <span>Chính xác</span>
                <strong>{summary.correctCount}/{summary.totalCount}</strong>
              </article>
              <article>
                <span>{summary.mode === "timeline" ? "Số mốc chuẩn" : "Combo cao nhất"}</span>
                <strong>{summary.mode === "timeline" ? summary.maxCombo : `x${summary.maxCombo}`}</strong>
              </article>
              <article>
                <span>Thời gian</span>
                <strong>{formatClock(summary.timeSpent)}</strong>
              </article>
            </div>

            {savingScore && <span className="summary-saving">Đang lưu điểm vào Bảng vàng...</span>}

            <div className="summary-actions">
              <button
                type="button"
                className="game-btn-primary"
                onClick={() => {
                  if (summary.mode === "blitz") startBlitz();
                  else if (summary.mode === "match") startMatch(matchLevel);
                  else startTimeline();
                }}
              >
                <RotateCcw size={14} /> Chơi lại ngay
              </button>
              <button type="button" className="game-btn-ghost" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Về sảnh trò chơi
              </button>
            </div>
          </section>
        ) : activeMode === "blitz" ? (
          <section className="game-stage">
            <div className="game-stage-bar">
              <button type="button" className="game-back-btn" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Thoát trận
              </button>
              <div className="game-hud">
                <div className="hud-hearts" aria-label={`Còn ${blitzHearts} mạng`}>
                  {[0, 1, 2].map((i) => (
                    <Heart key={i} size={16} className={i < blitzHearts ? "heart-alive" : "heart-lost"} />
                  ))}
                </div>
                <span className={`hud-combo${blitzCombo >= 2 ? " is-hot" : ""}`}>
                  <Flame size={13} /> Combo {blitzCombo} <b>×{blitzMultiplier}</b>
                </span>
                <span className="hud-score">
                  {blitzScore.toLocaleString("vi-VN")} <small>điểm</small>
                </span>
              </div>
            </div>

            <HourglassTimer
              totalSeconds={blitzTotalSeconds}
              secondsLeft={blitzSecondsLeft}
              isPaused={blitzPaused}
              isFinished={Boolean(summary)}
              flipKey={blitzFlipKey}
              onTogglePause={() => setBlitzPaused((v) => !v)}
            />

            <div className="blitz-powerups">
              <button type="button" onClick={handleBlitz5050} disabled={blitzUsed5050 || blitzPaused || Boolean(blitzFeedback)}>
                <Sparkles size={13} /> 50/50 {blitzUsed5050 && "(Đã dùng)"}
              </button>
              <button type="button" onClick={handleBlitzExtraTime} disabled={blitzUsedExtraTime || blitzPaused}>
                <Timer size={13} /> +10 giây {blitzUsedExtraTime && "(Đã dùng)"}
              </button>
              <button type="button" onClick={handleBlitzSkip} disabled={blitzUsedSkip || blitzPaused || Boolean(blitzFeedback)}>
                <ArrowRight size={13} /> Bỏ qua {blitzUsedSkip && "(Đã dùng)"}
              </button>
            </div>

            {currentBlitzQ && (
              <div className="blitz-question-card">
                {blitzPaused && (
                  <div className="quiz-pause-overlay">
                    <div className="quiz-pause-box">
                      <Hourglass size={22} color="#4939e8" />
                      <strong>Trò chơi đang tạm dừng</strong>
                      <button type="button" className="primary-action" onClick={() => setBlitzPaused(false)}>
                        <Play size={13} /> Tiếp tục
                      </button>
                    </div>
                  </div>
                )}

                <div className="blitz-q-head">
                  <span className="blitz-q-period">{currentBlitzQ.period}</span>
                  <span className="blitz-q-count">Câu {blitzIdx + 1} · Đúng {blitzCorrect}</span>
                </div>

                <h2>{currentBlitzQ.prompt}</h2>

                <div className="blitz-options">
                  {currentBlitzQ.options.map((opt, idx) => {
                    const isHidden = blitzHiddenOpts.includes(idx);
                    let stateClass = "";
                    if (blitzFeedback) {
                      if (idx === currentBlitzQ.answerIndex) stateClass = " is-right";
                      else if (idx === blitzFeedback.chosenIndex) stateClass = " is-wrong";
                    }
                    return (
                      <button
                        type="button"
                        key={`${currentBlitzQ.id}-${idx}`}
                        className={`blitz-opt${stateClass}${isHidden ? " is-hidden" : ""}`}
                        disabled={isHidden || blitzPaused || Boolean(blitzFeedback)}
                        onClick={() => handleBlitzAnswer(idx)}
                      >
                        <b>{String.fromCharCode(65 + idx)}</b>
                        <span>{opt}</span>
                        {blitzFeedback && idx === currentBlitzQ.answerIndex && <CheckCircle2 size={16} />}
                        {blitzFeedback && !blitzFeedback.isCorrect && idx === blitzFeedback.chosenIndex && <XCircle size={16} />}
                      </button>
                    );
                  })}
                </div>

                {blitzFeedback && (
                  <div className={`blitz-toast ${blitzFeedback.isCorrect ? "toast-good" : "toast-bad"}`}>
                    {blitzFeedback.isCorrect
                      ? `+${blitzFeedback.gain} điểm!${blitzFeedback.bonusTime ? ` (+${blitzFeedback.bonusTime} giây thưởng chuỗi!)` : ""}`
                      : `Sai rồi! Đáp án đúng là ${String.fromCharCode(65 + currentBlitzQ.answerIndex)}.`}
                  </div>
                )}
              </div>
            )}
          </section>
        ) : activeMode === "match" ? (
          <section className="game-stage">
            <div className="game-stage-bar">
              <button type="button" className="game-back-btn" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Thoát trận
              </button>
              <div className="match-level-pills">
                {MATCH_LEVELS.map((lvl) => (
                  <button
                    type="button"
                    key={lvl.pairs}
                    className={matchLevel.pairs === lvl.pairs ? "is-active" : ""}
                    onClick={() => startMatch(lvl)}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
              <div className="game-hud">
                <span className="hud-pairs">Đã ghép {matchMatchedIds.length / 2}/{matchCards.length / 2}</span>
                <span className="hud-moves">{matchMoves} lượt</span>
                <span className="hud-score">{matchScore.toLocaleString("vi-VN")} <small>điểm</small></span>
              </div>
            </div>

            <HourglassTimer
              totalSeconds={matchTotalSeconds}
              secondsLeft={matchSecondsLeft}
              isPaused={matchPaused}
              isFinished={Boolean(summary)}
              onTogglePause={() => setMatchPaused((v) => !v)}
            />

            {matchFact && (
              <div className="match-fact-banner">
                <Sparkles size={14} />
                <div>
                  <strong>{matchFact.title}</strong>
                  <span>{matchFact.detail}</span>
                </div>
                <b>+{matchFact.gain}</b>
              </div>
            )}

            <div className={`match-grid match-cols-${matchLevel.pairs === 8 ? 4 : matchLevel.pairs === 6 ? 4 : 4}`}>
              {matchPaused && (
                <div className="quiz-pause-overlay">
                  <div className="quiz-pause-box">
                    <Hourglass size={22} color="#4939e8" />
                    <strong>Trò chơi ghép đôi đang tạm dừng</strong>
                    <button type="button" className="primary-action" onClick={() => setMatchPaused(false)}>
                      <Play size={13} /> Tiếp tục
                    </button>
                  </div>
                </div>
              )}

              {matchCards.map((card) => {
                const isMatched = matchMatchedIds.includes(card.cardId);
                const isFlipped = isMatched || matchFlippedIds.includes(card.cardId);
                const isMismatch = matchMismatchIds.includes(card.cardId);

                return (
                  <button
                    type="button"
                    key={card.cardId}
                    className={`match-card${isFlipped ? " is-flipped" : ""}${isMatched ? " is-matched" : ""}${isMismatch ? " is-mismatch" : ""}`}
                    onClick={() => handleCardClick(card)}
                    disabled={isMatched || matchPaused}
                    aria-label={isFlipped ? `${card.badge}: ${card.text}` : "Thẻ úp lịch sử"}
                  >
                    <span className="match-card-inner">
                      <span className="match-card-front">
                        <Sparkles size={16} />
                        <b>Sử Ký</b>
                      </span>
                      <span className={`match-card-back side-${card.side}`}>
                        <small>{card.badge}</small>
                        <strong>{card.text}</strong>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="game-stage">
            <div className="game-stage-bar">
              <button type="button" className="game-back-btn" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Thoát trận
              </button>
              <div className="game-hud">
                <span className="hud-pairs">Vòng {tlRound}/{TIMELINE_TOTAL_ROUNDS}</span>
                <span className="hud-moves">Chuẩn {tlCorrectSlots}/{tlTotalSlots} mốc</span>
                <span className="hud-score">{tlScore.toLocaleString("vi-VN")} <small>điểm</small></span>
              </div>
            </div>

            <div className="timeline-card-panel">
              <div className="timeline-panel-head">
                <div>
                  <span className="timeline-kicker"><Clock3 size={12} /> SẮP XẾP TỪ XƯA ĐẾN NAY (TRÊN → DƯỚI)</span>
                  <h2>Xếp đúng trình tự thời gian các dấu mốc sau</h2>
                  <p>Nhấn 2 thẻ bất kỳ để hoán đổi cho nhau, hoặc dùng nút ↑ / ↓ ở bên phải mỗi thẻ.</p>
                </div>
              </div>

              <div className="timeline-sort-list">
                {tlEvents.map((ev, idx) => {
                  const isSelected = tlSelectedSlot === idx;
                  const slotCorrect = tlChecked ? tlRoundResult?.slotFlags[idx] : null;

                  return (
                    <div
                      key={ev.id}
                      className={`timeline-sort-item${isSelected ? " is-selected" : ""}${slotCorrect === true ? " is-right" : slotCorrect === false ? " is-wrong" : ""}`}
                      onClick={() => handleTimelineCardClick(idx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleTimelineCardClick(idx);
                        }
                      }}
                    >
                      <span className="tl-slot-num">#{idx + 1}</span>
                      <div className="tl-slot-body">
                        <div className="tl-slot-top">
                          <span className="tl-slot-period">{ev.period}</span>
                          {tlChecked && (
                            <span className="tl-slot-year">{ev.yearLabel}</span>
                          )}
                        </div>
                        <strong>{ev.title}</strong>
                        {tlChecked && ev.detail && <small>{ev.detail}</small>}
                      </div>

                      {!tlChecked ? (
                        <div className="tl-move-btns" onClick={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            aria-label="Đưa lên trên"
                            disabled={idx === 0}
                            onClick={() => swapTimelineSlots(idx, idx - 1)}
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Đưa xuống dưới"
                            disabled={idx === tlEvents.length - 1}
                            onClick={() => swapTimelineSlots(idx, idx + 1)}
                          >
                            <ArrowDown size={14} />
                          </button>
                        </div>
                      ) : (
                        <span className="tl-result-icon">
                          {slotCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {tlChecked && tlRoundResult && (
                <div className={`timeline-round-feedback${tlRoundResult.isPerfect ? " is-perfect" : ""}`}>
                  <strong>
                    {tlRoundResult.isPerfect
                      ? `Hoàn hảo! Đúng cả ${tlEvents.length} mốc (+${tlRoundResult.roundPoints} điểm)`
                      : `Đúng ${tlRoundResult.exactCount}/${tlEvents.length} vị trí (+${tlRoundResult.roundPoints} điểm)`}
                  </strong>
                  {!tlRoundResult.isPerfect && (
                    <div className="timeline-truth-strip">
                      <span>Thứ tự đúng:</span>
                      {tlRoundResult.sortedTruth.map((item, i) => (
                        <b key={item.id}>{i + 1}. {item.yearLabel} · {item.title}</b>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="timeline-panel-actions">
                {!tlChecked ? (
                  <button type="button" className="game-btn-primary" onClick={checkTimelineRound}>
                    <Check size={14} /> Kiểm tra vòng {tlRound}/{TIMELINE_TOTAL_ROUNDS}
                  </button>
                ) : (
                  <button type="button" className="game-btn-primary" onClick={advanceTimelineRound}>
                    {tlRound < TIMELINE_TOTAL_ROUNDS ? (
                      <>Vòng tiếp theo <ArrowRight size={14} /></>
                    ) : (
                      <>Xem tổng kết điểm <Trophy size={14} /></>
                    )}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
