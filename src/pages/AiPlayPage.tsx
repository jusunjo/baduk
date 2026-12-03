import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Board } from "@/components/Board";
import { useSquareFit } from "@/hooks/useSquareFit";
import { PrimaryButton, Screen, Spinner } from "@/components/Screen";
import type { Point, StoneColor } from "@/data/curriculum";
import {
  aiGameActions,
  formatScoreLead,
  levelMeta,
  normalizeLevelId,
  resultFromScoreLead,
  resultLabel,
  type AiBoardSize,
  type AiGameResult,
  type AiLevelId,
} from "@/lib/aiGames";
import { computeTerritory, emptyBoard, playMove, type Grid } from "@/lib/board";
import { komiForSize } from "@/lib/goRules";
import { gtpToPoint, pointToGtp } from "@/lib/gtp";
import {
  fetchKataAnalyze,
  fetchKataHealth,
  fetchKataMove,
  ownershipToTerritory,
  type KataMove,
} from "@/lib/katago";
import { haptic } from "@/lib/native";
import { sfx } from "@/lib/sfx";

type Phase = "play" | "scoring" | "over";
type PlayState = { size?: AiBoardSize; level?: AiLevelId | string };

type Snapshot = {
  board: Grid;
  moves: KataMove[];
  toPlay: StoneColor;
  lastMove: Point | null;
  passStreak: number;
  capturesB: number;
  capturesW: number;
  ko: Point | null;
  winrate: number | null;
  scoreLead: number | null;
};

function parseConfig(state: unknown): { size: AiBoardSize; level: AiLevelId } {
  const s = (state ?? {}) as PlayState;
  const size: AiBoardSize = s.size === 7 || s.size === 9 || s.size === 13 || s.size === 19 ? s.size : 9;
  return { size, level: normalizeLevelId(s.level) };
}

function countPlaced(moves: KataMove[]) {
  return moves.filter((m) => !m.pass).length;
}

export function AiPlayPage() {
  const navigate = useNavigate();
  const fit = useSquareFit<HTMLDivElement>();
  const location = useLocation();
  const { size, level } = useMemo(() => parseConfig(location.state), [location.state]);
  const meta = levelMeta(level);
  const visits = meta.visits;
  const soft = meta.soft;
  const levelLabel = meta.label;
  const komi = komiForSize(size);

  const [board, setBoard] = useState<Grid>(() => emptyBoard(size));
  const [moves, setMoves] = useState<KataMove[]>([]);
  const [toPlay, setToPlay] = useState<StoneColor>("B");
  const [lastMove, setLastMove] = useState<Point | null>(null);
  const [ko, setKo] = useState<Point | null>(null);
  const [thinking, setThinking] = useState(false);
  const [passStreak, setPassStreak] = useState(0);
  const [phase, setPhase] = useState<Phase>("play");
  const [status, setStatus] = useState("흑으로 두세요. AI가 백을 둡니다.");
  const [error, setError] = useState<string | null>(null);
  const [proxyOk, setProxyOk] = useState<boolean | null>(null);
  const [saved, setSaved] = useState(false);
  const [capturesB, setCapturesB] = useState(0);
  const [capturesW, setCapturesW] = useState(0);
  const [winrate, setWinrate] = useState<number | null>(null);
  const [scoreLead, setScoreLead] = useState<number | null>(null);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [finalResult, setFinalResult] = useState<AiGameResult | null>(null);
  const [territory, setTerritory] = useState<{ color: StoneColor; points: Point[] }[]>([]);
  const [showNumbers, setShowNumbers] = useState(false);
  const [history, setHistory] = useState<Snapshot[]>([]);

  const resetGame = useCallback(() => {
    setBoard(emptyBoard(size));
    setMoves([]);
    setToPlay("B");
    setLastMove(null);
    setKo(null);
    setPassStreak(0);
    setPhase("play");
    setThinking(false);
    setStatus("흑으로 두세요. AI가 백을 둡니다.");
    setError(null);
    setSaved(false);
    setCapturesB(0);
    setCapturesW(0);
    setWinrate(null);
    setScoreLead(null);
    setFinalScore(null);
    setFinalResult(null);
    setTerritory([]);
    setHistory([]);
  }, [size]);

  useEffect(() => {
    resetGame();
  }, [size, level, resetGame]);

  useEffect(() => {
    let cancelled = false;
    fetchKataHealth()
      .then((h) => {
        if (cancelled) return;
        setProxyOk(h.ok && h.hasKey);
        if (!h.hasKey) setError("프록시에 READ19_API_KEY가 없어요. .env를 확인하세요.");
      })
      .catch(() => {
        if (cancelled) return;
        setProxyOk(false);
        setError("KataGo 프록시에 연결할 수 없어요. 터미널에서 npm run katago 를 실행하세요.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pushHistory = useCallback(() => {
    setHistory((h) => [
      ...h,
      {
        board: board.map((row) => row.slice()),
        moves: [...moves],
        toPlay,
        lastMove,
        passStreak,
        capturesB,
        capturesW,
        ko,
        winrate,
        scoreLead,
      },
    ]);
  }, [board, moves, toPlay, lastMove, passStreak, capturesB, capturesW, ko, winrate, scoreLead]);

  const saveRecord = useCallback(
    (result: AiGameResult, moveCount: number, lead: number | null) => {
      if (saved) return;
      setSaved(true);
      aiGameActions.add({
        size,
        level,
        result,
        moveCount,
        scoreLead: lead,
        capturesB,
        capturesW,
      });
    },
    [saved, size, level, capturesB, capturesW],
  );

  const finishWithScore = useCallback(
    async (historyMoves: KataMove[], moveCount: number) => {
      setPhase("scoring");
      setThinking(true);
      setStatus("계가 중…");
      setError(null);
      try {
        const res = await fetchKataAnalyze({
          size,
          moves: historyMoves,
          maxVisits: Math.max(visits, 50),
          includeOwnership: true,
        });
        const lead = res.scoreLead;
        const result = resultFromScoreLead(lead);
        setFinalScore(lead);
        setFinalResult(result);
        setScoreLead(lead);
        setWinrate(res.winrate);
        const terr = ownershipToTerritory(res.ownership, size);
        setTerritory(terr.length ? terr : computeTerritory(board));
        setPhase("over");
        setStatus(formatScoreLead(lead));
        sfx.play("complete");
        saveRecord(result, moveCount, lead);
      } catch (e) {
        setPhase("over");
        setFinalResult("finished");
        setTerritory(computeTerritory(board));
        setStatus("대국 끝. 계가는 실패했어요.");
        setError(e instanceof Error ? e.message : "계가 실패");
        sfx.play("complete");
        saveRecord("finished", moveCount, null);
      } finally {
        setThinking(false);
      }
    },
    [board, saveRecord, size, visits],
  );

  const applyAiMove = useCallback(
    async (
      historyMoves: KataMove[],
      streakBeforeAi: number,
      boardNow: Grid,
      capsW: number,
      koNow: Point | null,
    ) => {
      setThinking(true);
      setError(null);
      try {
        const res = await fetchKataMove({ size, moves: historyMoves, maxVisits: visits, soft });
        setWinrate(res.winrate);
        setScoreLead(res.scoreLead);
        let raw = res.move?.trim() || "";
        // 유저가 패스하기 전에는 AI 단독 패스 금지 (초급 visits 부족 → pass 폴백 방지)
        if ((!raw || raw.toLowerCase() === "pass") && streakBeforeAi === 0) {
          const retry = await fetchKataMove({
            size,
            moves: historyMoves,
            maxVisits: Math.max(visits, 10),
            soft: Math.min(soft, 0.5),
          });
          setWinrate(retry.winrate ?? res.winrate);
          setScoreLead(retry.scoreLead ?? res.scoreLead);
          raw = retry.move?.trim() || "";
          if (!raw || raw.toLowerCase() === "pass") {
            throw new Error("AI가 둘 수를 못 골랐어요. 다시 두거나 무르기를 눌러 보세요.");
          }
        }
        if (raw.toLowerCase() === "pass") {
          const nextHistory: KataMove[] = [...historyMoves, { color: "W", pass: true }];
          setMoves(nextHistory);
          setLastMove(null);
          setKo(null);
          const streak = streakBeforeAi + 1;
          setPassStreak(streak);
          setToPlay("B");
          sfx.play("tap");
          if (streak >= 2) {
            await finishWithScore(nextHistory, nextHistory.length);
            return;
          }
          setStatus("AI가 패스했어요. 당신 차례예요.");
          return;
        }
        const point = gtpToPoint(raw, size);
        if (!point) throw new Error(`AI 수 해석 실패: ${raw}`);
        const played = playMove(boardNow, point, "W", { ko: koNow });
        if (!played) throw new Error(`AI 불법수: ${raw}`);
        setBoard(played.board);
        setMoves([...historyMoves, { color: "W", gtp: raw }]);
        setLastMove(point);
        setKo(played.ko);
        setPassStreak(0);
        setCapturesW(capsW + played.captured);
        setToPlay("B");
        sfx.play("correct");
        haptic.tap();
        const bits = [`AI가 ${raw}에 뒀어요`];
        if (played.captured > 0) bits.push(`포획 +${played.captured}`);
        if (res.winrate != null) bits.push(`흑 ${(res.winrate * 100).toFixed(0)}%`);
        setStatus(bits.join(" · "));
      } catch (e) {
        setError(e instanceof Error ? e.message : "AI 착점 실패");
        setStatus("AI 수를 가져오지 못했어요. 무르기를 눌러 보세요.");
      } finally {
        setThinking(false);
      }
    },
    [finishWithScore, size, soft, visits],
  );

  const onPlay = async (p: Point) => {
    if (phase !== "play" || thinking || toPlay !== "B" || proxyOk === false) return;
    const played = playMove(board, p, "B", { ko });
    if (!played) {
      sfx.play("wrong");
      haptic.wrong();
      setStatus(ko && ko.x === p.x && ko.y === p.y ? "패라서 당장 되따낼 수 없어요." : "둘 수 없는 자리예요.");
      return;
    }
    pushHistory();
    const gtp = pointToGtp(p, size);
    const historyMoves: KataMove[] = [...moves, { color: "B", gtp }];
    const nextCapsB = capturesB + played.captured;
    setBoard(played.board);
    setMoves(historyMoves);
    setLastMove(p);
    setKo(played.ko);
    setToPlay("W");
    setPassStreak(0);
    setCapturesB(nextCapsB);
    setStatus(played.captured > 0 ? `따냈어요! +${played.captured} · AI 생각 중…` : "AI가 생각 중…");
    sfx.play("tap");
    haptic.tap();
    await applyAiMove(historyMoves, 0, played.board, capturesW, played.ko);
  };

  const onPass = async () => {
    if (phase !== "play" || thinking || toPlay !== "B" || proxyOk === false) return;
    pushHistory();
    const streak = passStreak + 1;
    const historyMoves: KataMove[] = [...moves, { color: "B", pass: true }];
    setMoves(historyMoves);
    setLastMove(null);
    setKo(null);
    setPassStreak(streak);
    setToPlay("W");
    sfx.play("tap");
    if (streak >= 2) {
      await finishWithScore(historyMoves, historyMoves.length);
      return;
    }
    setStatus("패스했어요. AI 차례…");
    await applyAiMove(historyMoves, streak, board, capturesW, null);
  };

  const onResign = () => {
    if (thinking || phase !== "play") return;
    setPhase("over");
    setFinalResult("resign");
    setFinalScore(null);
    setTerritory([]);
    setStatus("기권했어요. AI 승!");
    sfx.play("complete");
    saveRecord("resign", moves.length, null);
  };

  const onUndo = () => {
    if (thinking || phase !== "play" || history.length === 0) return;
    const prev = history[history.length - 1]!;
    setHistory((h) => h.slice(0, -1));
    setBoard(prev.board);
    setMoves(prev.moves);
    setToPlay(prev.toPlay);
    setLastMove(prev.lastMove);
    setPassStreak(prev.passStreak);
    setCapturesB(prev.capturesB);
    setCapturesW(prev.capturesW);
    setKo(prev.ko);
    setWinrate(prev.winrate);
    setScoreLead(prev.scoreLead);
    setError(null);
    setStatus("한 수 무르었어요. 다시 두세요.");
    sfx.play("tap");
  };

  const goHub = () => {
    sfx.play("tap");
    navigate("/play", { replace: true });
  };

  const moveNumbers = useMemo(() => {
    if (!showNumbers) return [];
    const out: { at: Point; label: string }[] = [];
    let n = 0;
    // rebuild points from gtp for display — approximate by replaying
    let b = emptyBoard(size);
    let k: Point | null = null;
    for (const m of moves) {
      if (m.pass) continue;
      n += 1;
      try {
        const pt = gtpToPoint(m.gtp, size);
        if (!pt) continue;
        const played = playMove(b, pt, m.color, { ko: k });
        if (!played) continue;
        b = played.board;
        k = played.ko;
        out.push({ at: pt, label: String(n) });
      } catch {
        /* skip bad */
      }
    }
    return out;
  }, [moves, showNumbers, size]);

  return (
    <Screen lesson fit onClose={goHub} progress={phase === "over" ? 1 : undefined}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-1">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex rounded-lg bg-[#1CB0F6]/20 px-2.5 py-1 text-[12px] font-extrabold text-[#4CC3FF]">
              {size}×{size} · 상대 {levelLabel} · 덤 {komi}
            </span>
            <button
              type="button"
              onClick={() => {
                sfx.play("tap");
                setShowNumbers((v) => !v);
              }}
              className="rounded-lg px-2.5 py-1 text-[12px] font-extrabold"
              style={{
                backgroundColor: showNumbers ? "rgba(88,204,2,0.18)" : "#202F36",
                color: showNumbers ? "#89E219" : "#AEB8BE",
              }}
            >
              수순
            </button>
          </div>

          <div className="mb-2 grid grid-cols-2 gap-2">
            <PlayerCard
              title="흑 · 나"
              captures={capturesB}
              active={phase === "play" && toPlay === "B" && !thinking}
              stone="B"
            />
            <PlayerCard
              title="백 · AI"
              captures={capturesW}
              active={phase === "play" && (toPlay === "W" || thinking)}
              stone="W"
            />
          </div>

          {(winrate != null || scoreLead != null) && phase === "play" ? (
            <p className="mb-1 text-[12px] font-bold text-[#AEB8BE]">
              {winrate != null ? `흑 승률 ${(winrate * 100).toFixed(0)}%` : ""}
              {winrate != null && scoreLead != null ? " · " : ""}
              {scoreLead != null
                ? `추정 ${scoreLead >= 0 ? "흑" : "백"} ${Math.abs(scoreLead).toFixed(1)}집`
                : ""}
            </p>
          ) : null}

          <div className="flex min-h-[28px] items-start gap-2">
            {thinking ? <Spinner className="mt-0.5 h-5 w-5 shrink-0 text-[#89E219]" /> : null}
            <p className="duo-t1 break-keep text-[16px] font-extrabold leading-snug sm:text-[18px]">{status}</p>
          </div>
          {error ? <p className="duo-t-red mt-1 break-keep text-[13px] font-bold">{error}</p> : null}
        </div>

        <div ref={fit.ref} className="relative my-2 flex min-h-0 flex-1 items-center justify-center px-1">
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
              size={size}
              board={board}
              onPlay={phase === "play" && !thinking && toPlay === "B" ? onPlay : undefined}
              interactive={phase === "play" && !thinking && toPlay === "B"}
              lastMove={lastMove}
              territory={phase === "over" ? territory : []}
              marks={moveNumbers.map((m) => ({ at: m.at, type: "label" as const, label: m.label }))}
              showSize={false}
              className="h-full w-full max-w-none"
            />
          </div>
        </div>

        <div
          className="shrink-0 space-y-2 pt-2 pb-[max(12px,calc(env(safe-area-inset-bottom)+4px))] sm:pt-3"
          style={{ borderTop: "2px solid #37464F" }}
        >
          {phase === "scoring" ? (
            <PrimaryButton night disabled loading>
              계가 중…
            </PrimaryButton>
          ) : phase === "over" ? (
            <>
              <div
                className="rounded-2xl px-4 py-3 text-center"
                style={{ backgroundColor: "#202F36", boxShadow: "inset 0 0 0 2px #37464F" }}
              >
                <p className="text-[15px] font-extrabold text-white">
                  {finalResult ? resultLabel(finalResult) : "대국 종료"}
                </p>
                {finalScore != null ? (
                  <p className="mt-1 text-[13px] font-bold text-[#AEB8BE]">{formatScoreLead(finalScore)}</p>
                ) : null}
                <p className="mt-1 text-[12px] font-bold text-[#7A8A92]">
                  포획 흑 {capturesB} · 백 {capturesW} · {countPlaced(moves)}수
                </p>
              </div>
              <PrimaryButton
                night
                onClick={() => {
                  sfx.play("start");
                  navigate("/play", { replace: true, state: { openSetup: true } });
                }}
              >
                새 설정으로 한 판 더
              </PrimaryButton>
              <button type="button" className="mx-auto block py-2 text-[14px] font-bold text-[#9AA6AC]" onClick={goHub}>
                기록으로
              </button>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={thinking || history.length === 0}
                onClick={onUndo}
                className="flex h-14 items-center justify-center rounded-2xl text-[15px] font-extrabold text-white transition enabled:active:translate-y-[2px] disabled:opacity-40"
                style={{ backgroundColor: "#202F36", boxShadow: "0 4px 0 #0B1519" }}
              >
                무르기
              </button>
              <button
                type="button"
                disabled={thinking || toPlay !== "B" || proxyOk === false}
                onClick={() => void onPass()}
                className="flex h-14 items-center justify-center rounded-2xl text-[15px] font-extrabold text-white transition enabled:active:translate-y-[2px] disabled:opacity-40"
                style={{ backgroundColor: "#202F36", boxShadow: "0 4px 0 #0B1519" }}
              >
                패스
              </button>
              <button
                type="button"
                disabled={thinking}
                onClick={onResign}
                className="flex h-14 items-center justify-center rounded-2xl text-[15px] font-extrabold transition enabled:active:translate-y-[2px] disabled:opacity-40"
                style={{ backgroundColor: "#3A1F24", boxShadow: "0 4px 0 #1A0C0E", color: "#FF6B6B" }}
              >
                기권
              </button>
            </div>
          )}
        </div>
      </div>
    </Screen>
  );
}

function PlayerCard({
  title,
  captures,
  active,
  stone,
}: {
  title: string;
  captures: number;
  active: boolean;
  stone: StoneColor;
}) {
  return (
    <div
      className="rounded-2xl px-3 py-2.5"
      style={{
        backgroundColor: active ? "rgba(88,204,2,0.14)" : "#1A2C33",
        boxShadow: active ? "inset 0 0 0 2px #58CC02" : "inset 0 0 0 2px #37464F",
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-3.5 w-3.5 rounded-full"
          style={{
            backgroundColor: stone === "B" ? "#1a1f27" : "#f7f8fa",
            boxShadow: stone === "W" ? "inset 0 0 0 1px #d1d5db" : undefined,
          }}
        />
        <span className="text-[13px] font-extrabold text-white">{title}</span>
        {active ? <span className="ml-auto text-[11px] font-extrabold text-[#89E219]">두는 중</span> : null}
      </div>
      <p className="mt-1 text-[12px] font-bold text-[#AEB8BE]">포획 {captures}</p>
    </div>
  );
}
