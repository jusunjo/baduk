import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Board } from "@/components/Board";
import { BoardBuddy } from "@/components/BoardBuddy";
import { Confetti, PraiseBadge, pickPraise } from "@/components/Celebrate";
import { HansuMascot } from "@/components/HansuMascot";
import { PrimaryButton, Reveal, Screen } from "@/components/Screen";
import { aiBoard, gridToStones, useAiBoard } from "@/lib/aiBoard";
import { aiChat } from "@/lib/aiChat";
import { applySetup, isAnswer, playMove, resolveAnswer, type Grid } from "@/lib/board";
import { useCoach } from "@/lib/coach";
import { consumeHint, useHintBudget } from "@/lib/hintBudget";
import { haptic } from "@/lib/native";
import { findPractice, listPractice, type PracticeItem } from "@/lib/practice";
import { softHintPoints } from "@/lib/practiceHints";
import { useProgress } from "@/lib/progress";
import { sfx } from "@/lib/sfx";

export function PracticePlayPage() {
  const { lessonId = "", problemId = "" } = useParams();
  return <PracticePlay key={`${lessonId}/${problemId}`} lessonId={lessonId} problemId={problemId} />;
}

function PracticePlay({ lessonId, problemId }: { lessonId: string; problemId: string }) {
  const navigate = useNavigate();
  const p = useProgress();
  const item = p.rank ? findPractice(p.rank.track, lessonId, problemId) : null;
  const queue = p.rank ? listPractice(p.rank.track).filter((x) => x.lessonId === lessonId) : [];
  const idx = queue.findIndex((x) => x.problemId === problemId);
  const next = idx >= 0 ? queue[idx + 1] ?? null : null;

  if (!p.rank || !item) {
    return (
      <Screen onBack={() => navigate("/practice")} title="문제">
        <p className="mt-8 text-center text-[#777777]">문제를 찾을 수 없어요.</p>
      </Screen>
    );
  }

  return <Play item={item} next={next} index={Math.max(0, idx)} total={queue.length} />;
}

function Play({
  item,
  next,
  index,
  total,
}: {
  item: PracticeItem;
  next: PracticeItem | null;
  index: number;
  total: number;
}) {
  const navigate = useNavigate();
  const { feedback: aiFeedback } = useAiBoard();
  const stageRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);
  const [board, setBoard] = useState<Grid>(() => applySetup(item.size, item.setup));
  const [lastMove, setLastMove] = useState<{ x: number; y: number } | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState<{ x: number; y: number } | null>(null);
  const [wrongLine, setWrongLine] = useState<string | null>(null);
  const [hintOn, setHintOn] = useState(false);
  const [burst, setBurst] = useState<{ id: number; big: boolean } | null>(null);
  const [praise, setPraise] = useState<{ id: number; text: string; tone: "blue" | "orange" } | null>(null);
  const { remaining: hintLeft, canUse: hasHintLeft } = useHintBudget();
  const coach = useCoach();
  const hintTimer = useRef(0);
  const timers = useRef<number[]>([]);

  const playAs = item.playAs ?? "B";
  const sideLabel = playAs === "W" ? "백" : "흑";

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSide(Math.floor(Math.min(width, height, 720)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    aiBoard.setSession({
      lessonId: item.lessonId,
      size: board.length,
      stones: gridToStones(board),
      prompt: item.prompt,
      playAs: item.playAs ?? "B",
    });
  }, [item.lessonId, item.prompt, item.playAs, board]);

  useEffect(() => {
    aiChat.clear();
    aiBoard.clearFeedback();
    return () => aiBoard.clearSession();
  }, [item.id]);

  useEffect(
    () => () => {
      window.clearTimeout(hintTimer.current);
      timers.current.forEach(window.clearTimeout);
    },
    [],
  );

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const celebrate = useCallback(
    (opts: { praise?: string; tone?: "blue" | "orange"; confetti?: "small" | "big" }) => {
      const id = Date.now();
      if (opts.praise) {
        setPraise({ id, text: opts.praise, tone: opts.tone ?? "blue" });
        later(() => setPraise((cur) => (cur?.id === id ? null : cur)), 1100);
      }
      if (opts.confetti) {
        setBurst({ id, big: opts.confetti === "big" });
        later(() => setBurst((cur) => (cur?.id === id ? null : cur)), 2400);
      }
    },
    [later],
  );

  const resolved = resolveAnswer(item.answer, board);
  const needsPlay = !solved;
  const softPoints = needsPlay && hintOn ? softHintPoints(item, board) : [];

  const onPlay = (point: { x: number; y: number }) => {
    if (!needsPlay) return;
    const played = isAnswer(point, resolved, board) ? playMove(board, point, playAs) : null;
    if (played) {
      haptic.correct();
      sfx.play("correct");
      aiBoard.clearFeedback();
      const firstEasy = index === 0;
      if (played.captured > 0) {
        celebrate({
          praise: firstEasy ? `따냈어요! 첫 성공` : `따냈어요! +${played.captured}`,
          tone: "orange",
          confetti: firstEasy ? "big" : "small",
        });
      } else {
        celebrate({ praise: firstEasy ? "첫 문제 완료!" : pickPraise(), confetti: firstEasy ? "big" : "small" });
      }
      setBoard(played.board);
      setLastMove(point);
      setSolved(true);
      setWrong(null);
      setWrongLine(null);
      return;
    }
    haptic.wrong();
    sfx.play("wrong");
    setWrong(point);
    setWrongLine(
      hintOn
        ? (item.wrongHint ?? "초록 점을 눌러 보세요")
        : `${item.wrongHint ?? "다른 자리를 눌러 볼까요?"} · 힌트를 눌러 보세요`,
    );
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setWrong(null), 400);
  };

  const showHint = () => {
    if (!needsPlay || hintOn || !hasHintLeft) return;
    if (!consumeHint()) return;
    sfx.play("tap");
    haptic.tap();
    setHintOn(true);
    setWrongLine(null);
  };

  const hintDisabled = hintOn || !hasHintLeft;
  const hintLabel = hintOn ? "사용함" : hasHintLeft ? `남은 ${hintLeft}회` : "없음";

  const baseHighlights = needsPlay ? (item.highlight ?? []).filter((h) => !board[h.y]?.[h.x]) : [];
  const highlights = [...baseHighlights, ...softPoints, ...(aiFeedback?.highlights ?? [])].filter(
    (p, i, arr) => arr.findIndex((q) => q.x === p.x && q.y === p.y) === i,
  );

  const coachSpeech = solved
    ? item.feedback ?? "좋아요. 왜 맞았는지 아래에서 확인해요."
    : item.prompt;

  const footer = solved ? (
    next ? (
      <PrimaryButton
        night
        onClick={() => navigate(`/practice/${next.lessonId}/${next.problemId}`, { replace: true })}
      >
        다음 문제
      </PrimaryButton>
    ) : (
      <PrimaryButton night onClick={() => navigate("/practice")}>
        목록으로
      </PrimaryButton>
    )
  ) : (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={showHint}
        disabled={hintDisabled}
        className="flex h-14 w-[38%] shrink-0 flex-col items-center justify-center gap-0 rounded-2xl font-extrabold leading-tight transition active:translate-y-[2px] disabled:opacity-45"
        style={{
          backgroundColor: "#243830",
          color: "#89E219",
          border: "2px solid #37464F",
          boxShadow: hintDisabled ? "none" : "0 4px 0 #0B1519",
        }}
        aria-label={hintOn ? "힌트 사용함" : hasHintLeft ? `힌트 남은 ${hintLeft}회` : "힌트 없음"}
      >
        <span className="flex items-center gap-1 text-[15px]">
          <HintBulb />
          힌트
        </span>
        <span className="text-[11px] font-bold opacity-90">{hintLabel}</span>
      </button>
      <div className="min-w-0 flex-1">
        <PrimaryButton night disabled>
          {sideLabel} 차례 · 판을 눌러요
        </PrimaryButton>
      </div>
    </div>
  );

  return (
    <Screen
      lesson
      fit
      progress={(index + 1) / Math.max(1, total)}
      onClose={() => navigate("/practice")}
      cta={footer}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-[#CE82FF]/20 px-2.5 py-1">
              <span className="duo-t-berry text-[12px] font-extrabold">
                {item.chapterTitle}
                {total > 1 ? ` · ${index + 1}/${total}` : ""}
              </span>
            </span>
            <span
              className="inline-flex items-center rounded-lg px-2.5 py-1 text-[12px] font-extrabold text-white"
              style={{ backgroundColor: "rgba(28,176,246,0.28)" }}
            >
              {sideLabel} 차례
            </span>
            {index === 0 ? (
              <span
                className="inline-flex items-center rounded-lg px-2.5 py-1 text-[12px] font-extrabold text-white"
                style={{ backgroundColor: "rgba(88,204,2,0.28)" }}
              >
                쉬운 한 수
              </span>
            ) : null}
          </div>

          <div className="flex items-start gap-2.5">
            <HansuMascot size={44} bounce={!solved} />
            <div
              className="relative min-w-0 flex-1 rounded-2xl px-3.5 py-3"
              style={{ backgroundColor: "#243830", border: "2px solid #58CC02" }}
            >
              <span
                className="absolute -left-[7px] top-5 h-3 w-3 rotate-45"
                style={{
                  backgroundColor: "#243830",
                  borderBottom: "2px solid #58CC02",
                  borderLeft: "2px solid #58CC02",
                }}
                aria-hidden
              />
              <p className="text-[11px] font-extrabold tracking-wide text-[#89E219]">{coach.name}</p>
              <p
                key={coachSpeech}
                className="mt-1 break-keep text-[17px] font-extrabold leading-snug text-white sm:text-[18px]"
              >
                {coachSpeech}
              </p>
            </div>
          </div>

          {solved && item.explanation ? (
            <p className="mt-2 break-keep text-[13px] font-semibold leading-relaxed text-[#AEB8BE]">
              해설 · {item.explanation}
            </p>
          ) : null}
        </div>

        {burst && <Confetti key={burst.id} big={burst.big} />}
        <div ref={stageRef} className="relative mt-2 flex min-h-0 flex-1 items-center justify-center">
          {praise && <PraiseBadge key={praise.id} text={praise.text} tone={praise.tone} />}
          <div
            className="rounded-[24px] p-2"
            style={{ width: side || undefined, backgroundColor: "#1A2C33", boxShadow: "inset 0 0 0 2px #37464F" }}
          >
            <Board
              size={board.length}
              board={board}
              highlights={highlights}
              ghosts={aiFeedback?.ghosts}
              libertiesFor={item.libertiesFor}
              onPlay={onPlay}
              interactive={needsPlay}
              lastMove={lastMove}
              wrongFlash={wrong}
              showSize={false}
              className="max-w-none"
            />
          </div>
        </div>

        <div className="mt-1.5 flex min-h-[24px] shrink-0 items-center justify-center">
          {wrongLine && needsPlay ? (
            <Reveal key={wrongLine}>
              <p className="duo-t-red break-keep px-1 text-center text-[13px] font-extrabold">{wrongLine}</p>
            </Reveal>
          ) : null}
        </div>
        <BoardBuddy />
      </div>
    </Screen>
  );
}

function HintBulb() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M9 21h6v-1.5H9V21Zm3-19a7 7 0 0 0-4 12.6V17h8v-2.4A7 7 0 0 0 12 2Zm-2.5 13.2.5.3h4l.5-.3A5.5 5.5 0 1 1 9.5 15.2Z" />
    </svg>
  );
}
