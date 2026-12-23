import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Award, Check, CheckCircle2, Clock3,
  Crown, Flame, Gamepad2, Heart, Hourglass, Layers, Lock, LogOut, Play, RotateCcw,
  Shuffle, Sparkles, Star, Timer, Trophy, XCircle, Zap
} from "lucide-react";
import BrandMark from "../../components/BrandMark.jsx";
import GameSticker, { STICKER_CATALOG, getStickerMeta } from "../../components/GameStickers.jsx";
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

const LEVEL_META = {
  1: { level: 1, name: "Cấp 1", title: "Tập sự", multiplier: 1, stickerId: "lac-bird", unlockText: "Mở sẵn" },
  2: { level: 2, name: "Cấp 2", title: "Tinh thông", multiplier: 1.25, stickerId: "drum-buddy", unlockText: "Đạt ≥ 400đ Cấp 1" },
  3: { level: 3, name: "Cấp 3", title: "Trạng nguyên", multiplier: 1.5, stickerId: "dragon-baby", unlockText: "Đạt ≥ 900đ Cấp 2" }
};

const BLITZ_LEVELS = [
  { level: 1, seconds: 75, hearts: 4, basePoints: 100, label: "75s · 4 mạng", hint: "Dễ khởi động" },
  { level: 2, seconds: 60, hearts: 3, basePoints: 125, label: "60s · 3 mạng", hint: "Điểm ×1.25" },
  { level: 3, seconds: 45, hearts: 2, basePoints: 150, label: "45s · 2 mạng", hint: "Điểm ×1.5" }
];

const MATCH_LEVELS = [
  { level: 1, pairs: 4, seconds: 90, basePoints: 120, label: "4 cặp (90s)", hint: "Làm quen nhanh" },
  { level: 2, pairs: 6, seconds: 120, basePoints: 150, label: "6 cặp (120s)", hint: "Điểm thưởng cao" },
  { level: 3, pairs: 8, seconds: 140, basePoints: 190, label: "8 cặp (140s)", hint: "Thử thách lớn" }
];

const TIMELINE_LEVELS = [
  { level: 1, rounds: 2, cards: 4, slotPoints: 180, perfectBonus: 250, label: "2 vòng · 4 mốc", hint: "Dễ nắm mạch sử" },
  { level: 2, rounds: 3, cards: 5, slotPoints: 220, perfectBonus: 350, label: "3 vòng · 5 mốc", hint: "Độ khó chuẩn" },
  { level: 3, rounds: 4, cards: 6, slotPoints: 260, perfectBonus: 500, label: "4 vòng · 6 mốc", hint: "Đỉnh cao Sử Ký" }
];

const HAPPY_CHEERS = [
  "Giỏi quá trời luôn!",
  "Tuyệt đỉnh! Tiếp tục giữ phong độ nha!",
  "Chuẩn không cần chỉnh!",
  "Wow~ Siêu trí nhớ Sử Việt đây rồi!",
  "Hoan hô! Đúng phóc!"
];

const OOPS_CHEERS = [
  "Đừng buồn nha, câu sau gỡ lại liền!",
  "Suýt đúng rồi! Bình tĩnh chút xíu nào!",
  "Học thêm một mốc mới rồi, cố lên!",
  "Không sao đâu, đồng hành vẫn cổ vũ bạn!"
];

const DEFAULT_PROGRESSION = {
  playerLevel: {
    level: 1,
    title: "Mầm Non Sử Việt",
    stickerId: "lac-bird",
    totalScore: 0,
    currentFloor: 0,
    nextThreshold: 600,
    progressPercent: 0,
    isMax: false
  },
  totalScore: 0,
  gamesPlayed: 0,
  levelBests: {
    blitz: { 1: 0, 2: 0, 3: 0 },
    match: { 1: 0, 2: 0, 3: 0 },
    timeline: { 1: 0, 2: 0, 3: 0 }
  },
  unlockedLevels: { blitz: 1, match: 1, timeline: 1 },
  unlockedStickers: ["lac-bird"]
};

const COMPANION_STORAGE_KEY = "suky_companion_sticker";

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffleList(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTimelineRound(allEvents, usedIds, cardsPerRound = 5) {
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
      if (picked.length === Math.min(cardsPerRound, allEvents.length)) break;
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

function orderBlitzQuestions(questions, level) {
  if (level === 1) {
    const easy = shuffleList(questions.filter((q) => q.difficulty === "easy"));
    const medium = shuffleList(questions.filter((q) => q.difficulty === "medium" || !q.difficulty));
    const hard = shuffleList(questions.filter((q) => q.difficulty === "hard"));
    const rest = shuffleList(questions.filter((q) => q.difficulty && !["easy", "medium", "hard"].includes(q.difficulty)));
    return [...easy, ...medium, ...rest, ...hard];
  }
  if (level === 3) {
    const hard = shuffleList(questions.filter((q) => q.difficulty === "hard"));
    const medium = shuffleList(questions.filter((q) => q.difficulty === "medium" || !q.difficulty));
    const easy = shuffleList(questions.filter((q) => q.difficulty === "easy"));
    const rest = shuffleList(questions.filter((q) => q.difficulty && !["easy", "medium", "hard"].includes(q.difficulty)));
    return [...hard, ...medium, ...rest, ...easy];
  }
  return shuffleList(questions);
}

export default function GamePage({ user, onLogout, onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gameData, setGameData] = useState(null);
  const [activeMode, setActiveMode] = useState("lobby");
  const [hofTab, setHofTab] = useState("blitz");
  const [savingScore, setSavingScore] = useState(false);

  // Progression & Sticker UI states
  const [selectedLevels, setSelectedLevels] = useState({ blitz: 1, match: 1, timeline: 1 });
  const [stickerFilter, setStickerFilter] = useState("all");
  const [companionSticker, setCompanionSticker] = useState(() => {
    try {
      return window.localStorage.getItem(COMPANION_STORAGE_KEY) || "lac-bird";
    } catch {
      return "lac-bird";
    }
  });
  const [cheerBubble, setCheerBubble] = useState({
    stickerId: "lac-bird",
    text: "Cùng bay qua ngàn năm sử Việt nha!",
    mood: "idle"
  });

  // --- Shared summary state ---
  const [summary, setSummary] = useState(null);

  // --- Mode 1: Blitz state ---
  const [blitzLevelCfg, setBlitzLevelCfg] = useState(BLITZ_LEVELS[0]);
  const [blitzQueue, setBlitzQueue] = useState([]);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzMaxCombo, setBlitzMaxCombo] = useState(0);
  const [blitzHearts, setBlitzHearts] = useState(4);
  const [blitzCorrect, setBlitzCorrect] = useState(0);
  const [blitzTotal, setBlitzTotal] = useState(0);
  const [blitzSecondsLeft, setBlitzSecondsLeft] = useState(75);
  const [blitzTotalSeconds, setBlitzTotalSeconds] = useState(75);
  const [blitzPaused, setBlitzPaused] = useState(false);
  const [blitzFlipKey, setBlitzFlipKey] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState(null);
  const [blitzHiddenOpts, setBlitzHiddenOpts] = useState([]);
  const [blitzUsed5050, setBlitzUsed5050] = useState(false);
  const [blitzUsedExtraTime, setBlitzUsedExtraTime] = useState(false);
  const [blitzUsedSkip, setBlitzUsedSkip] = useState(false);

  // --- Mode 2: Memory Match state ---
  const [matchLevel, setMatchLevel] = useState(MATCH_LEVELS[0]);
  const [matchCards, setMatchCards] = useState([]);
  const [matchFlippedIds, setMatchFlippedIds] = useState([]);
  const [matchMatchedIds, setMatchMatchedIds] = useState([]);
  const [matchMismatchIds, setMatchMismatchIds] = useState([]);
  const [matchScore, setMatchScore] = useState(0);
  const [matchCombo, setMatchCombo] = useState(0);
  const [matchMaxCombo, setMatchMaxCombo] = useState(0);
  const [matchMoves, setMatchMoves] = useState(0);
  const [matchSecondsLeft, setMatchSecondsLeft] = useState(90);
  const [matchTotalSeconds, setMatchTotalSeconds] = useState(90);
  const [matchPaused, setMatchPaused] = useState(false);
  const [matchFact, setMatchFact] = useState(null);

  // --- Mode 3: Timeline Sorter state ---
  const [tlLevelCfg, setTlLevelCfg] = useState(TIMELINE_LEVELS[0]);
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
    level: blitzLevelCfg.level,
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
    level: matchLevel.level,
    score: matchScore,
    combo: matchCombo,
    maxCombo: matchMaxCombo,
    matchedCount: matchMatchedIds.length / 2,
    pairCount: matchCards.length / 2,
    secondsLeft: matchSecondsLeft,
    totalSeconds: matchTotalSeconds
  };

  const progression = gameData?.progression || DEFAULT_PROGRESSION;
  const unlockedLevels = progression.unlockedLevels || DEFAULT_PROGRESSION.unlockedLevels;
  const levelBests = progression.levelBests || DEFAULT_PROGRESSION.levelBests;
  const unlockedStickers = progression.unlockedStickers || DEFAULT_PROGRESSION.unlockedStickers;
  const playerLevel = progression.playerLevel || DEFAULT_PROGRESSION.playerLevel;

  const activeCompanionMeta = useMemo(
    () => getStickerMeta(unlockedStickers.includes(companionSticker) ? companionSticker : "lac-bird"),
    [companionSticker, unlockedStickers]
  );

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

  function triggerCheer(text, mood = "happy", customStickerId = null) {
    setCheerBubble({
      stickerId: customStickerId || activeCompanionMeta.id,
      text,
      mood
    });
  }

  function handleSelectCompanion(stickerId) {
    if (!unlockedStickers.includes(stickerId)) return;
    setCompanionSticker(stickerId);
    const meta = getStickerMeta(stickerId);
    setCheerBubble({ stickerId, text: meta.moodQuote, mood: "happy" });
    try {
      window.localStorage.setItem(COMPANION_STORAGE_KEY, stickerId);
    } catch {
      // ignore storage errors
    }
  }

  function handleSelectLevel(mode, level) {
    if (level > (unlockedLevels[mode] || 1)) return;
    setSelectedLevels((prev) => ({ ...prev, [mode]: level }));
  }

  useEffect(() => {
    api("/game/data")
      .then((data) => {
        setGameData(data);
        const prog = data?.progression;
        if (prog?.unlockedLevels) {
          setSelectedLevels({
            blitz: prog.unlockedLevels.blitz || 1,
            match: prog.unlockedLevels.match || 1,
            timeline: prog.unlockedLevels.timeline || 1
          });
        }
        const unlocked = prog?.unlockedStickers || ["lac-bird"];
        setCompanionSticker((prev) => {
          const valid = unlocked.includes(prev) ? prev : "lac-bird";
          const meta = getStickerMeta(valid);
          setCheerBubble({ stickerId: valid, text: meta.moodQuote, mood: "idle" });
          return valid;
        });
      })
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));

    return () => clearAllTimeouts();
  }, []);

  async function saveScoreToServer({ mode, level, score, maxCombo, correctCount, totalCount, timeSpent }) {
    setSavingScore(true);
    try {
      const response = await api("/game/scores", {
        method: "POST",
        body: JSON.stringify({
          mode,
          level,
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
        progression: response.progression || previous.progression,
        topScores: {
          ...previous.topScores,
          [mode]: response.modeTop
        }
      } : previous));
      if (response.newlyUnlockedLevel) {
        setSelectedLevels((prev) => ({ ...prev, [mode]: response.newlyUnlockedLevel }));
      }
      setSummary((previous) => (previous ? {
        ...previous,
        isNewRecord: response.isNewRecord,
        newlyUnlockedStickers: response.newlyUnlockedStickers || [],
        newlyUnlockedLevel: response.newlyUnlockedLevel || null,
        leveledUpRank: Boolean(response.leveledUpRank),
        newRank: response.progression?.playerLevel || null
      } : previous));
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
    triggerCheer(activeCompanionMeta.moodQuote, "idle");
  }

  // ==================== MODE 1: BLITZ ====================
  function startBlitz(levelNum = selectedLevels.blitz || 1) {
    if (!gameData?.blitzQuestions?.length) {
      setError("Chưa có dữ liệu câu hỏi cho chế độ Tốc độ.");
      return;
    }
    const cfg = BLITZ_LEVELS.find((l) => l.level === levelNum) || BLITZ_LEVELS[0];
    clearAllTimeouts();
    finishedRef.current = false;
    setSummary(null);
    setBlitzLevelCfg(cfg);
    setBlitzQueue(orderBlitzQuestions(gameData.blitzQuestions, cfg.level));
    setBlitzIdx(0);
    setBlitzScore(0);
    setBlitzCombo(0);
    setBlitzMaxCombo(0);
    setBlitzHearts(cfg.hearts);
    setBlitzCorrect(0);
    setBlitzTotal(0);
    setBlitzTotalSeconds(cfg.seconds);
    setBlitzSecondsLeft(cfg.seconds);
    setBlitzPaused(false);
    setBlitzFlipKey((k) => k + 1);
    setBlitzFeedback(null);
    setBlitzHiddenOpts([]);
    setBlitzUsed5050(false);
    setBlitzUsedExtraTime(false);
    setBlitzUsedSkip(false);
    setActiveMode("blitz");
    triggerCheer(`Sẵn sàng ${LEVEL_META[cfg.level].name} · ${LEVEL_META[cfg.level].title} chưa nào!`, "idle");
  }

  function finishBlitz(reason) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearAllTimeouts();
    const st = blitzStateRef.current;
    const elapsed = Math.max(1, st.totalSeconds - st.secondsLeft);
    setSummary({
      mode: "blitz",
      level: st.level,
      reason,
      score: st.score,
      maxCombo: st.maxCombo,
      correctCount: st.correct,
      totalCount: st.total,
      timeSpent: elapsed,
      isNewRecord: false,
      newlyUnlockedStickers: [],
      newlyUnlockedLevel: null,
      leveledUpRank: false
    });
    setHofTab("blitz");
    saveScoreToServer({
      mode: "blitz",
      level: st.level,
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
      const gain = blitzLevelCfg.basePoints * multiplier;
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
      triggerCheer(
        bonusTime > 0
          ? `Combo ×${nextCombo}! Tặng thêm +${bonusTime}s nè!`
          : pickRandom(HAPPY_CHEERS),
        "happy",
        nextCombo >= 3 && unlockedStickers.includes("bamboo-panda") ? "bamboo-panda" : null
      );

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
      triggerCheer(pickRandom(OOPS_CHEERS), "oops");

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
    triggerCheer("Đã loại bỏ 2 đáp án nhiễu rồi nè!", "happy");
  }

  function handleBlitzExtraTime() {
    if (blitzUsedExtraTime || blitzPaused || summary) return;
    setBlitzUsedExtraTime(true);
    setBlitzSecondsLeft((prev) => prev + 10);
    setBlitzTotalSeconds((prev) => prev + 10);
    setBlitzFlipKey((k) => k + 1);
    triggerCheer("Thêm +10 giây rồi, bình tĩnh chọn nha!", "happy", unlockedStickers.includes("hourglass-star") ? "hourglass-star" : null);
  }

  function handleBlitzSkip() {
    if (blitzUsedSkip || blitzPaused || blitzFeedback || summary) return;
    setBlitzUsedSkip(true);
    setBlitzHiddenOpts([]);
    triggerCheer("Chuyển sang câu mới nha!", "idle");
    if (blitzIdx + 1 >= blitzQueue.length) {
      finishBlitz("Đã hoàn thành lượt câu hỏi");
    } else {
      setBlitzIdx((idx) => idx + 1);
    }
  }

  // ==================== MODE 2: MEMORY MATCH ====================
  function startMatch(levelArg = selectedLevels.match || 1) {
    const levelObj = typeof levelArg === "object"
      ? levelArg
      : (MATCH_LEVELS.find((l) => l.level === levelArg) || MATCH_LEVELS[0]);
    const allPairs = gameData?.matchPairs || [];
    if (allPairs.length < 4) {
      setError("Chưa đủ cặp dữ liệu lịch sử để chơi Ghép đôi.");
      return;
    }
    clearAllTimeouts();
    finishedRef.current = false;
    setSummary(null);
    setMatchLevel(levelObj);
    setSelectedLevels((prev) => ({ ...prev, match: levelObj.level }));

    const count = Math.min(levelObj.pairs, allPairs.length);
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
    setMatchTotalSeconds(levelObj.seconds);
    setMatchSecondsLeft(levelObj.seconds);
    setMatchPaused(false);
    setMatchFact(null);
    setActiveMode("match");
    triggerCheer(`Lật mở ${count} cặp thẻ ${LEVEL_META[levelObj.level].title} thôi nào!`, "idle");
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
      level: st.level,
      reason,
      score: totalScore,
      bonusScore,
      maxCombo: st.maxCombo,
      correctCount: st.matchedCount,
      totalCount: st.pairCount,
      timeSpent: elapsed,
      isNewRecord: false,
      newlyUnlockedStickers: [],
      newlyUnlockedLevel: null,
      leveledUpRank: false
    });
    setHofTab("match");
    saveScoreToServer({
      mode: "match",
      level: st.level,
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
      const gain = matchLevel.basePoints * Math.min(4, nextCombo);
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
      triggerCheer(
        nextCombo >= 2 ? `Khớp liền ${nextCombo} cặp! +${gain} điểm!` : "Tìm đúng cặp rồi! Xịn xò quá!",
        "happy",
        unlockedStickers.includes("scroll-cat") ? "scroll-cat" : null
      );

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
      triggerCheer("Chưa khớp rồi, nhớ vị trí để lật lại nhé!", "oops");
      scheduleTimeout(() => {
        setMatchFlippedIds([]);
        setMatchMismatchIds([]);
      }, 750);
    }
  }

  // ==================== MODE 3: TIMELINE SORTER ====================
  function startTimeline(levelNum = selectedLevels.timeline || 1) {
    const allEvents = gameData?.timelineEvents || [];
    if (allEvents.length < 4) {
      setError("Chưa đủ sự kiện lịch sử có mốc năm để chơi Dòng thời gian.");
      return;
    }
    const cfg = TIMELINE_LEVELS.find((l) => l.level === levelNum) || TIMELINE_LEVELS[0];
    clearAllTimeouts();
    finishedRef.current = false;
    usedTimelineIdsRef.current = new Set();
    setSummary(null);
    setTlLevelCfg(cfg);

    const firstRound = buildTimelineRound(allEvents, usedTimelineIdsRef.current, cfg.cards);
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
    triggerCheer(`Xếp đúng ${cfg.cards} sự kiện từ xưa đến nay nha!`, "idle");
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
    const roundPoints = exactCount * tlLevelCfg.slotPoints + (isPerfect ? tlLevelCfg.perfectBonus : 0);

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

    if (isPerfect) {
      triggerCheer(`Hoàn hảo 100%! Nhận trọn +${roundPoints} điểm!`, "happy", unlockedStickers.includes("hat-scholar") ? "hat-scholar" : null);
    } else if (exactCount >= Math.ceil(tlEvents.length / 2)) {
      triggerCheer(`Rất tốt! Đúng ${exactCount}/${tlEvents.length} mốc rồi đó!`, "happy");
    } else {
      triggerCheer("Xem lại thứ tự đúng để nhớ lâu hơn nha!", "oops");
    }

    if (tlRound >= tlLevelCfg.rounds) {
      const elapsed = Math.max(1, Math.round((Date.now() - tlStartedAt) / 1000));
      saveScoreToServer({
        mode: "timeline",
        level: tlLevelCfg.level,
        score: nextScore,
        maxCombo: nextCorrect,
        correctCount: nextCorrect,
        totalCount: nextTotal,
        timeSpent: elapsed
      });
    }
  }

  function advanceTimelineRound() {
    if (tlRound >= tlLevelCfg.rounds) {
      const elapsed = Math.max(1, Math.round((Date.now() - tlStartedAt) / 1000));
      setSummary({
        mode: "timeline",
        level: tlLevelCfg.level,
        reason: `Đã hoàn thành ${tlLevelCfg.rounds} vòng Dòng Chảy Thời Gian (${LEVEL_META[tlLevelCfg.level].title})`,
        score: tlScore,
        maxCombo: tlCorrectSlots,
        correctCount: tlCorrectSlots,
        totalCount: tlTotalSlots,
        timeSpent: elapsed,
        isNewRecord: false,
        newlyUnlockedStickers: [],
        newlyUnlockedLevel: null,
        leveledUpRank: false
      });
      setHofTab("timeline");
      return;
    }

    const nextRound = buildTimelineRound(gameData?.timelineEvents || [], usedTimelineIdsRef.current, tlLevelCfg.cards);
    for (const ev of nextRound) usedTimelineIdsRef.current.add(ev.id);

    setTlRound((r) => r + 1);
    setTlEvents(nextRound);
    setTlSelectedSlot(null);
    setTlChecked(false);
    setTlRoundResult(null);
    triggerCheer(`Vòng ${tlRound + 1}/${tlLevelCfg.rounds}! Cố lên nha!`, "idle");
  }

  function renderLevelSwitcher(mode, levelConfigs) {
    const unlockedMax = unlockedLevels[mode] || 1;
    const chosen = selectedLevels[mode] || 1;
    const modeBests = levelBests[mode] || { 1: 0, 2: 0, 3: 0 };

    return (
      <div className="mode-level-box">
        <div className="mode-level-pills" role="group" aria-label={`Chọn cấp độ ${MODE_LABELS[mode]}`}>
          {levelConfigs.map((cfg) => {
            const isUnlocked = cfg.level <= unlockedMax;
            const isActive = chosen === cfg.level;
            const best = modeBests[cfg.level] || 0;
            const meta = LEVEL_META[cfg.level];
            return (
              <button
                type="button"
                key={cfg.level}
                className={`mode-level-pill${isActive ? " is-active" : ""}${!isUnlocked ? " is-locked" : ""}`}
                disabled={!isUnlocked}
                title={isUnlocked ? `${meta.name} · ${meta.title} (${cfg.label})` : `Cần ${meta.unlockText.toLowerCase()} để mở`}
                onClick={() => handleSelectLevel(mode, cfg.level)}
              >
                <span className="pill-head">
                  {isUnlocked ? (best > 0 ? <Star size={10} className="pill-star" /> : null) : <Lock size={10} />}
                  {meta.name}
                </span>
                <small>{isUnlocked ? (best > 0 ? `${best}đ` : meta.title) : "Khóa"}</small>
              </button>
            );
          })}
        </div>
        <div className="mode-level-info">
          {(() => {
            const activeCfg = levelConfigs.find((l) => l.level === chosen) || levelConfigs[0];
            const nextLocked = levelConfigs.find((l) => l.level > unlockedMax);
            return (
              <>
                <span className="level-spec-tag">{LEVEL_META[activeCfg.level].title}: <b>{activeCfg.label}</b> · {activeCfg.hint}</span>
                {nextLocked && (
                  <span className="level-unlock-hint">
                    <Lock size={10} /> Mở {LEVEL_META[nextLocked.level].name}: {LEVEL_META[nextLocked.level].unlockText}
                  </span>
                )}
              </>
            );
          })()}
        </div>
      </div>
    );
  }

  function renderCheerCompanion() {
    return (
      <div className={`game-cheer-bar mood-${cheerBubble.mood}`}>
        <GameSticker
          id={cheerBubble.stickerId}
          size={46}
          animated
          className={cheerBubble.mood === "happy" ? "is-bouncing" : cheerBubble.mood === "oops" ? "is-wiggling" : ""}
        />
        <div className="cheer-bubble">
          <strong>{getStickerMeta(cheerBubble.stickerId).name}</strong>
          <span>{cheerBubble.text}</span>
        </div>
      </div>
    );
  }

  const currentBlitzQ = blitzQueue[blitzIdx];
  const blitzMultiplier = Math.min(4, 1 + Math.floor(Math.max(0, blitzCombo - 1) / 2));
  const hofList = useMemo(() => gameData?.topScores?.[hofTab] || [], [gameData, hofTab]);
  const currentUserId = user._id || user.id;

  const filteredStickers = useMemo(() => {
    if (stickerFilter === "unlocked") return STICKER_CATALOG.filter((s) => unlockedStickers.includes(s.id));
    if (stickerFilter === "locked") return STICKER_CATALOG.filter((s) => !unlockedStickers.includes(s.id));
    return STICKER_CATALOG;
  }, [stickerFilter, unlockedStickers]);

  const currentActiveLevel = activeMode === "blitz"
    ? blitzLevelCfg.level
    : activeMode === "match"
      ? matchLevel.level
      : tlLevelCfg.level;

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
                <div className="game-hero-badges">
                  <span className="game-kicker"><Gamepad2 size={12} /> ĐẤU TRƯỜNG SỬ HỌC</span>
                  <span className="game-rank-pill">
                    <Sparkles size={11} /> Hạng {playerLevel.level} · {playerLevel.title}
                  </span>
                </div>
                <h1>Vừa chơi vừa nâng cấp, sưu tầm sticker cực xinh!</h1>
                <p>Chinh phục 3 cấp độ (Tập sự → Tinh thông → Trạng nguyên) ở mỗi trò chơi để mở khóa trọn bộ 12 sticker lịch sử Việt Nam dễ thương.</p>

                <div className="hero-xp-wrap">
                  <div className="hero-xp-labels">
                    <span>Tổng điểm tích lũy: <b>{progression.totalScore.toLocaleString("vi-VN")} điểm</b></span>
                    <span>
                      {playerLevel.isMax
                        ? "Đã đạt danh hiệu tối thượng!"
                        : `Còn ${(playerLevel.nextThreshold - progression.totalScore).toLocaleString("vi-VN")}đ để lên Hạng ${playerLevel.level + 1}`}
                    </span>
                  </div>
                  <div className="hero-xp-track">
                    <i style={{ width: `${playerLevel.progressPercent}%` }} />
                  </div>
                  <div className="hero-xp-meta">
                    <span><Star size={11} /> Đã mở <b>{unlockedStickers.length}/{STICKER_CATALOG.length}</b> sticker</span>
                    <span><Trophy size={11} /> Đã chơi <b>{progression.gamesPlayed}</b> trận</span>
                  </div>
                </div>
              </div>

              <div className="game-hero-side">
                <div className="companion-showcase">
                  <div className="companion-bubble">{activeCompanionMeta.moodQuote}</div>
                  <GameSticker id={activeCompanionMeta.id} size={86} animated />
                  <span className="companion-tag">Đồng hành: <b>{activeCompanionMeta.name}</b></span>
                </div>

                <div className="game-best-grid">
                  <article>
                    <span>Tốc độ</span>
                    <strong>{(gameData?.personalBest?.blitz || 0).toLocaleString("vi-VN")}</strong>
                    <small>Cấp {unlockedLevels.blitz}/3</small>
                  </article>
                  <article>
                    <span>Ghép đôi</span>
                    <strong>{(gameData?.personalBest?.match || 0).toLocaleString("vi-VN")}</strong>
                    <small>Cấp {unlockedLevels.match}/3</small>
                  </article>
                  <article>
                    <span>Thời gian</span>
                    <strong>{(gameData?.personalBest?.timeline || 0).toLocaleString("vi-VN")}</strong>
                    <small>Cấp {unlockedLevels.timeline}/3</small>
                  </article>
                </div>
              </div>
            </section>

            <section className="game-modes-grid" aria-label="Chọn chế độ trò chơi">
              <article className="game-mode-card mode-blitz">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-blitz.jpg" alt="Cột cờ Hà Nội - Đấu trường Tốc độ" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Zap size={17} /></span>
                    <span className="mode-badge">CẤP {unlockedLevels.blitz}/3 · {LEVEL_META[selectedLevels.blitz || 1].title.toUpperCase()}</span>
                  </div>
                  <GameSticker id="hourglass-star" size={44} className="mode-corner-sticker" />
                </div>
                <div className="mode-card-body">
                  <h2>Đấu trường Tốc độ</h2>
                  <p>Trả lời nhanh trắc nghiệm dưới áp lực đồng hồ cát. Duy trì chuỗi đúng để nhân hệ số điểm ×4 và nhận thêm giây thưởng.</p>
                  {renderLevelSwitcher("blitz", BLITZ_LEVELS)}
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.blitz || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={() => startBlitz(selectedLevels.blitz || 1)} disabled={!gameData?.blitzQuestions?.length}>
                      <Play size={13} /> Chơi Cấp {selectedLevels.blitz || 1}
                    </button>
                  </div>
                </div>
              </article>

              <article className="game-mode-card mode-match">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-match.jpg" alt="Cầu Thê Húc - Ghép Đôi Sử Ký" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Layers size={17} /></span>
                    <span className="mode-badge">CẤP {unlockedLevels.match}/3 · LẬT THẺ 3D</span>
                  </div>
                  <GameSticker id="scroll-cat" size={44} className="mode-corner-sticker" />
                </div>
                <div className="mode-card-body">
                  <h2>Ghép Đôi Sử Ký</h2>
                  <p>Lật mở và ghép đúng các cặp Mốc năm – Sự kiện, Nhân vật – Vai trò trong thời gian ngắn nhất để giành thưởng tốc độ.</p>
                  {renderLevelSwitcher("match", MATCH_LEVELS)}
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.match || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={() => startMatch(selectedLevels.match || 1)} disabled={(gameData?.matchPairs?.length || 0) < 4}>
                      <Play size={13} /> Chơi Cấp {selectedLevels.match || 1}
                    </button>
                  </div>
                </div>
              </article>

              <article className="game-mode-card mode-timeline">
                <div className="mode-card-cover">
                  <img className="mode-card-cover-img" src="/assets/images/games/game-timeline.jpg" alt="Tháp Rùa Hồ Hoàn Kiếm - Dòng Chảy Thời Gian" loading="lazy" />
                  <div className="mode-card-top">
                    <span className="mode-icon"><Hourglass size={17} /></span>
                    <span className="mode-badge">CẤP {unlockedLevels.timeline}/3 · DÒNG THỜI GIAN</span>
                  </div>
                  <GameSticker id="hat-scholar" size={44} className="mode-corner-sticker" />
                </div>
                <div className="mode-card-body">
                  <h2>Dòng Chảy Thời Gian</h2>
                  <p>Sắp xếp các sự kiện lịch sử theo đúng thứ tự từ xưa đến nay qua nhiều vòng đấu để ghi điểm tối đa và mở khóa cấp mới.</p>
                  {renderLevelSwitcher("timeline", TIMELINE_LEVELS)}
                  <div className="mode-card-foot">
                    <span>Kỷ lục: <b>{(gameData?.personalBest?.timeline || 0).toLocaleString("vi-VN")} điểm</b></span>
                    <button type="button" onClick={() => startTimeline(selectedLevels.timeline || 1)} disabled={(gameData?.timelineEvents?.length || 0) < 4}>
                      <Play size={13} /> Chơi Cấp {selectedLevels.timeline || 1}
                    </button>
                  </div>
                </div>
              </article>
            </section>

            {/* Cute Sticker Album */}
            <section className="game-sticker-album" aria-label="Bộ sưu tập Sticker Sử Ký">
              <div className="sticker-album-head">
                <div>
                  <span className="hof-eyebrow"><Sparkles size={13} /> BỘ SƯU TẬP DỄ THƯƠNG</span>
                  <h2>Bộ sưu tập Sticker Sử Ký</h2>
                  <p>Chọn một bé sticker đã mở làm bạn đồng hành cổ vũ trong mỗi trận đấu nhé!</p>
                </div>
                <div className="sticker-album-controls">
                  <span className="sticker-count-pill">
                    Đã sưu tầm <b>{unlockedStickers.length}/{STICKER_CATALOG.length}</b> sticker
                  </span>
                  <div className="hof-tabs">
                    {[
                      { id: "all", label: "Tất cả" },
                      { id: "unlocked", label: "Đã mở" },
                      { id: "locked", label: "Chưa mở" }
                    ].map((tab) => (
                      <button
                        type="button"
                        key={tab.id}
                        className={stickerFilter === tab.id ? "hof-tab active" : "hof-tab"}
                        onClick={() => setStickerFilter(tab.id)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredStickers.length > 0 ? (
                <div className="sticker-grid">
                  {filteredStickers.map((sticker) => {
                    const isUnlocked = unlockedStickers.includes(sticker.id);
                    const isCompanion = activeCompanionMeta.id === sticker.id;
                    return (
                      <article
                        key={sticker.id}
                        className={`sticker-card${isUnlocked ? " is-unlocked" : " is-locked"}${isCompanion ? " is-companion" : ""}`}
                        style={{ "--sticker-accent": sticker.accent, "--sticker-bg": sticker.bg }}
                      >
                        <div className="sticker-card-art">
                          <GameSticker id={sticker.id} size={72} locked={!isUnlocked} />
                          {!isUnlocked && (
                            <span className="sticker-lock-dot" aria-hidden="true">
                              <Lock size={11} />
                            </span>
                          )}
                        </div>
                        <div className="sticker-card-copy">
                          <strong>{sticker.name}</strong>
                          <small>{isUnlocked ? sticker.title : sticker.unlockHint}</small>
                        </div>
                        {isUnlocked ? (
                          <button
                            type="button"
                            className={`sticker-pick-btn${isCompanion ? " is-selected" : ""}`}
                            onClick={() => handleSelectCompanion(sticker.id)}
                          >
                            {isCompanion ? (<><Star size={11} /> Đang đồng hành</>) : "Chọn đồng hành"}
                          </button>
                        ) : (
                          <span className="sticker-locked-tag"><Lock size={10} /> Chưa mở</span>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="hof-empty">
                  <Sparkles size={16} /> Chưa có sticker nào trong mục này.
                </div>
              )}
            </section>

            {/* Hall of Fame */}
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
                    const lvl = entry.level || 1;
                    return (
                      <article className={`hof-row${isOwn ? " is-own" : ""}`} key={`${entry.userId}-${idx}`}>
                        <span className={`hof-rank rank-${idx + 1}`}>#{idx + 1}</span>
                        <UserAvatar name={entry.name} avatar={entry.avatar} className="hof-avatar" initialsMode="pair" />
                        <div className="hof-person">
                          <strong>
                            {entry.name}
                            <span className={`hof-lvl-badge lvl-${lvl}`}>Cấp {lvl}</span>
                            {isOwn && <em>Bạn</em>}
                          </strong>
                          <small>{hofTab === "timeline" ? `Chuẩn ${entry.maxCombo} mốc` : `Combo tối đa ×${Math.max(1, entry.maxCombo)}`}</small>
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
            <div className="summary-sticker-hero">
              <GameSticker id={activeCompanionMeta.id} size={96} animated className="is-popping" />
            </div>

            <div className="summary-badges">
              <span className={`summary-level-chip lvl-${summary.level || 1}`}>
                {LEVEL_META[summary.level || 1].name} · {LEVEL_META[summary.level || 1].title}
              </span>
              {summary.isNewRecord && (
                <span className="summary-record-badge"><Crown size={12} /> KỶ LỤC MỚI!</span>
              )}
              {summary.leveledUpRank && summary.newRank && (
                <span className="summary-rankup-badge">
                  <Sparkles size={12} /> THĂNG HẠNG {summary.newRank.level}: {summary.newRank.title}
                </span>
              )}
            </div>

            <span className="summary-mode">{MODE_LABELS[summary.mode]}</span>
            <h1>{summary.score.toLocaleString("vi-VN")} điểm</h1>
            <p className="summary-reason">{summary.reason}</p>

            {summary.newlyUnlockedLevel && (
              <div className="summary-level-unlock">
                <GameSticker id={LEVEL_META[summary.newlyUnlockedLevel].stickerId} size={46} animated />
                <div>
                  <strong>🎉 Mở khóa {LEVEL_META[summary.newlyUnlockedLevel].name} · {LEVEL_META[summary.newlyUnlockedLevel].title}!</strong>
                  <span>Bạn đã sẵn sàng chinh phục thử thách tiếp theo.</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const targetLevel = summary.newlyUnlockedLevel;
                    if (summary.mode === "blitz") startBlitz(targetLevel);
                    else if (summary.mode === "match") startMatch(targetLevel);
                    else startTimeline(targetLevel);
                  }}
                >
                  Lên Cấp {summary.newlyUnlockedLevel} ngay <ArrowRight size={13} />
                </button>
              </div>
            )}

            {summary.newlyUnlockedStickers?.length > 0 && (
              <div className="summary-new-stickers">
                <h3><Sparkles size={13} /> Nhận {summary.newlyUnlockedStickers.length} sticker mới cực xinh!</h3>
                <div className="summary-stickers-row">
                  {summary.newlyUnlockedStickers.map((sid) => {
                    const meta = getStickerMeta(sid);
                    return (
                      <div className="summary-sticker-item" key={sid} style={{ background: meta.bg }}>
                        <GameSticker id={sid} size={62} animated className="is-popping" />
                        <strong>{meta.name}</strong>
                        <small>{meta.title}</small>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="summary-stats">
              <article>
                <span>Chính xác</span>
                <strong>{summary.correctCount}/{summary.totalCount}</strong>
              </article>
              <article>
                <span>{summary.mode === "timeline" ? "Số mốc chuẩn" : "Combo cao nhất"}</span>
                <strong>{summary.mode === "timeline" ? summary.maxCombo : `×${summary.maxCombo}`}</strong>
              </article>
              <article>
                <span>Thời gian</span>
                <strong>{formatClock(summary.timeSpent)}</strong>
              </article>
            </div>

            {savingScore && <span className="summary-saving">Đang lưu điểm & đồng bộ sticker vào MongoDB...</span>}

            <div className="summary-actions">
              <button
                type="button"
                className="game-btn-primary"
                onClick={() => {
                  const lvl = summary.level || 1;
                  if (summary.mode === "blitz") startBlitz(lvl);
                  else if (summary.mode === "match") startMatch(lvl);
                  else startTimeline(lvl);
                }}
              >
                <RotateCcw size={14} /> Chơi lại Cấp {summary.level || 1}
              </button>
              <button type="button" className="game-btn-ghost" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Về sảnh & Bộ sưu tập
              </button>
            </div>
          </section>
        ) : activeMode === "blitz" ? (
          <section className="game-stage">
            <div className="game-stage-bar">
              <button type="button" className="game-back-btn" onClick={returnToLobby}>
                <ArrowLeft size={14} /> Thoát trận
              </button>
              <span className={`stage-level-chip lvl-${currentActiveLevel}`}>
                {LEVEL_META[currentActiveLevel].name} · {LEVEL_META[currentActiveLevel].title}
              </span>
              <div className="game-hud">
                <div className="hud-hearts" aria-label={`Còn ${blitzHearts} mạng`}>
                  {Array.from({ length: blitzLevelCfg.hearts }).map((_, i) => (
                    <Heart key={i} size={15} className={i < blitzHearts ? "heart-alive" : "heart-lost"} />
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

            {renderCheerCompanion()}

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
                {MATCH_LEVELS.map((lvl) => {
                  const isUnlocked = lvl.level <= (unlockedLevels.match || 1);
                  return (
                    <button
                      type="button"
                      key={lvl.pairs}
                      className={`${matchLevel.level === lvl.level ? "is-active" : ""}${!isUnlocked ? " is-locked" : ""}`}
                      disabled={!isUnlocked}
                      title={isUnlocked ? lvl.label : `Cần ${LEVEL_META[lvl.level].unlockText.toLowerCase()} để mở`}
                      onClick={() => startMatch(lvl)}
                    >
                      {!isUnlocked && <Lock size={10} />} Cấp {lvl.level} · {lvl.label}
                    </button>
                  );
                })}
              </div>
              <div className="game-hud">
                <span className="hud-pairs">Đã ghép {matchMatchedIds.length / 2}/{matchCards.length / 2}</span>
                <span className="hud-moves">{matchMoves} lượt</span>
                <span className="hud-score">{matchScore.toLocaleString("vi-VN")} <small>điểm</small></span>
              </div>
            </div>

            {renderCheerCompanion()}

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

            <div className={`match-grid match-cols-4`}>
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
                        <GameSticker id={activeCompanionMeta.id} size={42} />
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
              <span className={`stage-level-chip lvl-${currentActiveLevel}`}>
                {LEVEL_META[currentActiveLevel].name} · {LEVEL_META[currentActiveLevel].title}
              </span>
              <div className="game-hud">
                <span className="hud-pairs">Vòng {tlRound}/{tlLevelCfg.rounds}</span>
                <span className="hud-moves">Chuẩn {tlCorrectSlots}/{tlTotalSlots} mốc</span>
                <span className="hud-score">{tlScore.toLocaleString("vi-VN")} <small>điểm</small></span>
              </div>
            </div>

            {renderCheerCompanion()}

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
                    <Check size={14} /> Kiểm tra vòng {tlRound}/{tlLevelCfg.rounds}
                  </button>
                ) : (
                  <button type="button" className="game-btn-primary" onClick={advanceTimelineRound}>
                    {tlRound < tlLevelCfg.rounds ? (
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
