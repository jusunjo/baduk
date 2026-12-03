import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { BoardBuddy } from "@/components/BoardBuddy";
import { useSquareFit } from "@/hooks/useSquareFit";
import { Confetti, PraiseBadge, pickPraise, useCelebrate } from "@/components/Celebrate";
import { HansuMascot } from "@/components/HansuMascot";
import { PrimaryButton } from "@/components/Screen";
import type { Point } from "@/data/curriculum";
import type { Exercise } from "@/data/path/types";
import { aiBoard, gridToStones } from "@/lib/aiBoard";
import { aiChat } from "@/lib/aiChat";
import { applySetup, keyOf, playMove, pointsMatch, type Grid } from "@/lib/board";
import { useCoach } from "@/lib/coach";
import { consumeHint, useHintBudget } from "@/lib/hintBudget";
import { haptic } from "@/lib/native";
import { sfx, XP_PER_CORRECT } from "@/lib/sfx";
import { actions } from "@/lib/store";

export type MissionCompleteStats = { xp: number };

const RETRY_SUFFIX = "-retry";

/** 틀린 문제를 미션 끝에 한 번 더 내기 위한 복사본 */
function retryCopy(ex: Exercise): Exercise {
  return {
    ...ex,
    id: `${ex.id}${RETRY_SUFFIX}`,
    prompt: `한 번 더: ${ex.prompt.replace(/^다시: /u, "")}`,
  };
}

function choiceSlotHeight(exercises: Exercise[]): number {
  let maxRows = 0;
  for (const e of exercises) {
    const cs = e.choices ?? [];
    if (!cs.length) continue;
    const compact = cs.every((c) => c.label.length <= 4);
    const cols = compact ? (cs.length <= 3 ? 3 : 2) : 1;
    maxRows = Math.max(maxRows, Math.ceil(cs.length / cols));
  }
  if (maxRows <= 0) return 0;
  return maxRows * 52 + (maxRows - 1) * 8;
}

export function MissionPlay({
  title,
  exercises,
  hearts,
  onHeartLost,
  onStep,
  onComplete,
  onFirstAttempt,
  retryWrong = true,
}: {
  title: string;
  subtitle?: string;
  exercises: Exercise[];
  hearts: number;
  onHeartLost: () => void;
  onStep?: (index: number, total: number) => void;
  onComplete: (stats: MissionCompleteStats) => void;
  /** 문제마다 첫 시도 결과 (다시 내는 복사본은 제외) */
  onFirstAttempt?: (ex: Exercise, correct: boolean) => void;
  /** 틀린 문제를 미션 끝에 한 번 더 내요 */
  retryWrong?: boolean;
}) {
  const [queue, setQueue] = useState<Exercise[]>(exercises);
  const [idx, setIdx] = useState(0);
  /** 지금 문제에서 이미 틀렸는지 */
  const missedCur = useRef(false);
  const [board, setBoard] = useState<Grid>(() => applySetup(exercises[0]?.size ?? 9, exercises[0]?.setup));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [wrong, setWrong] = useState<Point | null>(null);
  const [picked, setPicked] = useState<Point | null>(null);
  const [lastMove, setLastMove] = useState<Point | null>(null);
  const [earnedXp, setEarnedXp] = useState(0);
  const [hintOn, setHintOn] = useState(false);
  const { remaining: hintLeft, canUse: hasHintLeft } = useHintBudget();
  const coach = useCoach();
  const { burst, praise, celebrate } = useCelebrate();
  const fit = useSquareFit<HTMLDivElement>(400);

  const ex = queue[idx];
  const choiceH = useMemo(() => choiceSlotHeight(exercises), [exercises]);
  const hintEligible = !!ex && ex.type === "move" && !ok && !(ex.marks?.length);

  useEffect(() => {
    if (!ex) return;
    aiBoard.setSession({
      lessonId: ex.id,
      size: board.length,
      stones: gridToStones(board),
      prompt: ex.prompt,
      playAs: ex.playAs ?? "B",
    });
  }, [ex, board]);

  useEffect(() => {
    aiChat.clear();
    aiBoard.clearFeedback();
    return () => aiBoard.clearSession();
  }, [ex?.id]);

  useEffect(() => {
    onStep?.(idx, queue.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue.length]);

  const load = (i: number) => {
    const next = queue[i];
    if (i !== idx) missedCur.current = false;
    setIdx(i);
    onStep?.(i, queue.length);
    setBoard(applySetup(next.size, next.setup));
    setFeedback(null);
    setOk(false);
    setWrong(null);
    setPicked(null);
    setLastMove(null);
    setHintOn(false);
  };

  const showHint = () => {
    if (!hintEligible || hintOn || !hasHintLeft) return;
    if (!consumeHint()) return;
    sfx.play("tap");
    haptic.tap();
    setHintOn(true);
  };

  const finish = (xp: number) => {
    sfx.play("complete");
    onComplete({ xp });
  };

  const advance = () => {
    sfx.play("tap");
    if (idx + 1 >= queue.length) {
      finish(earnedXp);
      return;
    }
    load(idx + 1);
  };

  const succeed = (msg?: string, opts?: { praise?: string; tone?: "blue" | "orange" }) => {
    if (!missedCur.current && !ex.id.endsWith(RETRY_SUFFIX)) onFirstAttempt?.(ex, true);
    sfx.play("correct");
    sfx.play("xp");
    haptic.correct();
    actions.addXp(XP_PER_CORRECT);
    setEarnedXp((v) => v + XP_PER_CORRECT);
    setOk(true);
    setFeedback(msg ?? ex.correctText ?? `좋아요! +${XP_PER_CORRECT} XP`);
    celebrate({
      praise: opts?.praise ?? pickPraise(),
      tone: opts?.tone ?? "blue",
      confetti: "small",
    });
  };

  /** 읽기(개념) 카드 — 정답 판정 없이 바로 다음으로 */
  const acknowledgeRead = () => {
    sfx.play("tap");
    sfx.play("xp");
    haptic.tap();
    actions.addXp(XP_PER_CORRECT);
    const nextXp = earnedXp + XP_PER_CORRECT;
    setEarnedXp(nextXp);
    celebrate({ praise: pickPraise(), confetti: "small" });
    if (idx + 1 >= queue.length) {
      finish(nextXp);
      return;
    }
    load(idx + 1);
  };

  const fail = (at?: Point) => {
    if (!missedCur.current) {
      missedCur.current = true;
      if (!ex.id.endsWith(RETRY_SUFFIX)) {
        onFirstAttempt?.(ex, false);
        if (retryWrong) setQueue((q) => [...q, retryCopy(ex)]);
      }
    }
    sfx.play("wrong");
    haptic.wrong();
    onHeartLost();
    setOk(false);
    setWrong(at ?? null);
    setFeedback(ex.wrongText ?? ex.hint ?? "다시 생각해 보세요.");
  };

  const onTap = (p: Point) => {
    if (ok || !ex) return;
    if (ex.type === "read") return;
    // 이미 틀린 피드백 중이면 같은 칸 연타는 무시 (하트 연속 소모 방지)
    if (wrong && picked && pointsMatch(picked, p)) return;

    if (ex.type === "choice") {
      const hit = (ex.choices ?? []).some((c) => pointsMatch(c.at, p));
      if (!hit) return;
      setPicked(p);
      const good = (ex.correct ?? []).some((c) => pointsMatch(c, p));
      if (good) succeed();
      else fail(p);
      return;
    }

    const playAs = ex.playAs ?? "B";
    const next = playMove(board, p, playAs);
    if (!next) {
      setPicked(p);
      fail(p);
      return;
    }
    const good = (ex.correct ?? []).some((c) => pointsMatch(c, p));
    setBoard(next.board);
    setPicked(p);
    setLastMove(p);
    if (good) {
      if (next.captured > 0) succeed(undefined, { praise: `따냈어요! +${next.captured}`, tone: "orange" });
      else succeed();
    } else fail(p);
  };

  const choiceTone = (at: Point) => {
    if (!picked && !ok) return "idle" as const;
    const isPick = !!picked && pointsMatch(picked, at);
    const isCorrect = (ex.correct ?? []).some((c) => pointsMatch(c, at));
    if (isCorrect && (ok || isPick)) return "correct" as const;
    if (isPick && !ok) return "wrong" as const;
    if (ok) return "dim" as const;
    return "idle" as const;
  };

  if (!ex) return null;

  const choices = ex.choices ?? [];
  const compactChoices = choices.length > 0 && choices.every((c) => c.label.length <= 4);
  const sideLabel = (ex.playAs ?? "B") === "W" ? "백" : "흑";
  const coachSpeech = ok ? feedback ?? "좋아요!" : ex.prompt;
  const softHighlights =
    hintOn && hintEligible ? (ex.correct ?? []).filter((p) => !board[p.y]?.[p.x]) : [];

  const hintDisabled = hintOn || !hasHintLeft;
  const hintLabel = hintOn ? "사용함" : hasHintLeft ? `남은 ${hintLeft}회` : "없음";
  const hintButton = hintEligible ? (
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
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 프롬프트 높이 고정 — 힌트/문장 길이 바뀌어도 보드가 덜컹이지 않게 */}
      <div className="shrink-0 px-1" style={{ minHeight: 88 }}>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#CE82FF]/20 px-2.5 py-1">
            <span className="flex h-4 w-4 items-center justify-center rounded-md bg-[#CE82FF] text-[10px] font-black text-white">
              ◆
            </span>
            <span className="duo-t-berry text-[12px] font-extrabold">{title}</span>
          </div>
          {ex.type !== "read" ? (
            <span
              className="inline-flex items-center rounded-lg px-2.5 py-1 text-[12px] font-extrabold text-white"
              style={{ backgroundColor: "rgba(28,176,246,0.28)" }}
            >
              {sideLabel} 차례
            </span>
          ) : null}
          {hearts <= 0 ? null : <BoardBuddy docked />}
        </div>

        {ex.type !== "read" ? (
          <div className="flex items-start gap-2.5">
            <HansuMascot size={44} bounce={!ok} />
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
        ) : (
          <p className="break-keep text-[20px] font-extrabold leading-snug text-white sm:text-[22px]">{ex.prompt}</p>
        )}
      </div>

      {burst && <Confetti key={burst.id} big={burst.big} />}

      {/* 판만 남는 높이에 맞춤 — overflow로 잘리지 않게 */}
      <div ref={fit.ref} className="relative my-2 flex min-h-0 flex-1 items-center justify-center px-1">
        {praise && <PraiseBadge key={praise.id} text={praise.text} tone={praise.tone} />}
        <div
          className="shrink-0 rounded-[20px] p-1.5 sm:rounded-[24px] sm:p-2.5"
          style={{
            backgroundColor: "#1A2C33",
            boxShadow: "inset 0 0 0 2px #37464F",
            width: fit.side ?? 0,
            height: fit.side ?? 0,
            visibility: fit.side ? "visible" : "hidden",
          }}
        >
          <Board
            size={ex.size}
            board={board}
            marks={ex.marks}
            highlights={softHighlights}
            onPlay={ex.type === "read" ? undefined : onTap}
            interactive={ex.type !== "read" && !ok}
            lastMove={lastMove}
            wrongFlash={wrong}
            showSize={false}
            className="h-full w-full max-w-none"
          />
        </div>
      </div>

      {/* 보기 슬롯 높이 고정 — choice ↔ move 전환 시 보드 점프 방지 */}
      <div className="shrink-0 px-1" style={{ minHeight: choiceH || undefined }}>
        {ex.type === "choice" ? (
          <div
            className={
              compactChoices
                ? `grid gap-2 ${choices.length <= 3 ? "grid-cols-3" : "grid-cols-2"}`
                : "flex flex-col gap-2"
            }
          >
            {choices.map((c) => {
              const tone = choiceTone(c.at);
              const style =
                tone === "correct"
                  ? { backgroundColor: "rgba(88,204,2,0.18)", boxShadow: "inset 0 0 0 2px #58CC02", color: "#89E219" }
                  : tone === "wrong"
                    ? { backgroundColor: "rgba(255,75,75,0.16)", boxShadow: "inset 0 0 0 2px #FF4B4B", color: "#FF6B6B" }
                    : tone === "dim"
                      ? { backgroundColor: "#1A2C33", boxShadow: "inset 0 0 0 2px #37464F", color: "#AEB8BE", opacity: 0.55 }
                      : { backgroundColor: "#1A2C33", boxShadow: "inset 0 0 0 2px #37464F", color: "#FFFFFF" };
              return (
                <button
                  key={keyOf(c.at)}
                  type="button"
                  disabled={ok}
                  onClick={() => onTap(c.at)}
                  style={style}
                  className={`flex w-full items-center justify-center rounded-2xl px-3 font-extrabold transition active:translate-y-[2px] disabled:active:translate-y-0 ${
                    compactChoices ? "min-h-[48px] text-[18px]" : "min-h-[48px] px-4 py-2.5 text-[16px] sm:min-h-[56px] sm:text-[17px]"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div
        className="relative mt-2 shrink-0 pt-2 pb-[max(12px,calc(env(safe-area-inset-bottom)+4px))] sm:mt-3 sm:pt-3"
        style={{ borderTop: "2px solid #37464F" }}
      >
        {/* 정답·오답 배너 — 자리를 차지하지 않고 하단 버튼 위에 겹쳐 떠요 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-full z-30 mb-2">
          {feedback ? (
            <div
              className="flex w-full animate-rise-in flex-col justify-center rounded-2xl px-3 py-2 sm:px-4"
              style={
                ok
                  ? { backgroundColor: "#1F3A16", color: "#89E219", boxShadow: "inset 0 0 0 2px #58CC02, 0 -6px 18px rgba(0,0,0,0.35)" }
                  : { backgroundColor: "#3A1C1F", color: "#FF6B6B", boxShadow: "inset 0 0 0 2px #FF4B4B, 0 -6px 18px rgba(0,0,0,0.35)" }
              }
            >
              <p className="text-[14px] font-extrabold sm:text-[15px]">{ok ? "정답!" : "아쉬워요"}</p>
              <p
                className="mt-0.5 line-clamp-2 break-keep text-[13px] font-semibold leading-snug sm:text-[14px]"
                style={{ color: ok ? "#D6F5A8" : "#FFC2C2" }}
              >
                {feedback}
              </p>
            </div>
          ) : null}
        </div>
        {ex.type === "read" ? (
          <PrimaryButton night onClick={acknowledgeRead}>
            {idx + 1 >= queue.length ? "완료" : "다음"}
          </PrimaryButton>
        ) : ok ? (
          <PrimaryButton night onClick={advance}>
            {idx + 1 >= queue.length ? "완료" : "계속하기"}
          </PrimaryButton>
        ) : wrong ? (
          <div className="flex gap-2">
            {hintButton}
            <div className="min-w-0 flex-1">
              <PrimaryButton
                night
                onClick={() => {
                  sfx.play("tap");
                  load(idx);
                }}
              >
                다시 두기
              </PrimaryButton>
            </div>
          </div>
        ) : hintButton ? (
          <div className="flex gap-2">
            {hintButton}
            <div className="min-w-0 flex-1">
              <PrimaryButton night disabled>
                {ex.type === "choice" ? "골라 보세요" : "판을 눌러요"}
              </PrimaryButton>
            </div>
          </div>
        ) : (
          <PrimaryButton night disabled>
            {ex.type === "choice" ? "골라 보세요" : "판을 눌러요"}
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}

function HintBulb() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M9 21h6v-1.5H9V21Zm3-19a7 7 0 0 0-4 12.6V17h8v-2.4A7 7 0 0 0 12 2Zm-2.5 13.2.5.3h4l.5-.3A5.5 5.5 0 1 1 9.5 15.2Z" />
    </svg>
  );
}
