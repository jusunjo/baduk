import { useSyncExternalStore } from "react";

export type AiBoardSize = 7 | 9 | 13 | 19;
/** 급수 표기용 레벨 id (내부 visits는 숨김) */
export type AiLevelId =
  | "g50"
  | "g40"
  | "g30"
  | "g25"
  | "g20"
  | "g15"
  | "g10"
  | "g7"
  | "g5"
  | "g3"
  | "g1"
  // 예전 저장분 호환
  | "easy"
  | "normal"
  | "hard";

/** 유저(흑) 기준 */
export type AiGameResult = "resign" | "win" | "lose" | "draw" | "finished";

export type AiGameRecord = {
  id: string;
  at: number;
  size: AiBoardSize;
  level: AiLevelId;
  result: AiGameResult;
  moveCount: number;
  /** 흑 기준 집 차 (덤 포함 추정). 양수면 흑 우세 */
  scoreLead?: number | null;
  capturesB?: number;
  capturesW?: number;
};

export type AiLevelMeta = {
  id: AiLevelId;
  /** 화면: 30급 */
  label: string;
  blurb: string;
  /** 엔진용 — UI에 노출하지 않음 */
  visits: number;
  /**
   * 0=최강 착점만, 1=후보 중 거의 아무거나.
   * visits만으로는 초급이 너무 세서, 약한 후보를 고르게 함.
   */
  soft: number;
};

/** 유저에게는 급수만 보이고, visits/soft는 엔진에만 씀 */
export const AI_LEVELS: AiLevelMeta[] = [
  { id: "g50", label: "50급", blurb: "돌만 두는 연습", visits: 2, soft: 0.95 },
  { id: "g40", label: "40급", blurb: "아주 쉽게", visits: 2, soft: 0.85 },
  { id: "g30", label: "30급", blurb: "처음 두는 분", visits: 3, soft: 0.72 },
  { id: "g25", label: "25급", blurb: "규칙만 막 익혔을 때", visits: 4, soft: 0.55 },
  { id: "g20", label: "20급", blurb: "따내기·연결 연습", visits: 5, soft: 0.4 },
  { id: "g15", label: "15급", blurb: "한 판을 끝까지", visits: 12, soft: 0.28 },
  { id: "g10", label: "10급", blurb: "포석·사활 감각", visits: 25, soft: 0.18 },
  { id: "g7", label: "7급", blurb: "중급 실전", visits: 50, soft: 0.1 },
  { id: "g5", label: "5급", blurb: "꽤 진지하게", visits: 100, soft: 0.05 },
  { id: "g3", label: "3급", blurb: "강한 상대", visits: 200, soft: 0.02 },
  { id: "g1", label: "1급", blurb: "최고 난이도", visits: 400, soft: 0 },
];

const LEGACY: Record<"easy" | "normal" | "hard", AiLevelId> = {
  easy: "g40",
  normal: "g15",
  hard: "g5",
};

export const AI_SIZES: { size: AiBoardSize; label: string; blurb: string }[] = [
  { size: 7, label: "7줄", blurb: "아주 짧게" },
  { size: 9, label: "9줄", blurb: "입문에 좋아요" },
  { size: 13, label: "13줄", blurb: "중반 감각" },
  { size: 19, label: "19줄", blurb: "정식 판" },
];

const KEY = "hansu/ai-games";
const MAX = 30;

function load(): AiGameRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (g): g is AiGameRecord =>
        !!g &&
        typeof g === "object" &&
        typeof (g as AiGameRecord).id === "string" &&
        typeof (g as AiGameRecord).at === "number",
    );
  } catch {
    return [];
  }
}

let games = load();
const listeners = new Set<() => void>();

function emit() {
  localStorage.setItem(KEY, JSON.stringify(games));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAiGames(): AiGameRecord[] {
  return useSyncExternalStore(subscribe, () => games);
}

export function normalizeLevelId(id: string | undefined | null): AiLevelId {
  if (!id) return "g40";
  if (id === "easy" || id === "normal" || id === "hard") return LEGACY[id];
  if (AI_LEVELS.some((l) => l.id === id)) return id as AiLevelId;
  return "g40";
}

export function levelMeta(id: AiLevelId | string) {
  const nid = normalizeLevelId(id);
  return AI_LEVELS.find((l) => l.id === nid) ?? AI_LEVELS.find((l) => l.id === "g40")!;
}

export const aiGameActions = {
  add(record: Omit<AiGameRecord, "id" | "at"> & { id?: string; at?: number }) {
    const next: AiGameRecord = {
      id: record.id ?? `ai-${Date.now()}`,
      at: record.at ?? Date.now(),
      size: record.size,
      level: normalizeLevelId(record.level),
      result: record.result,
      moveCount: record.moveCount,
      scoreLead: record.scoreLead ?? null,
      capturesB: record.capturesB ?? 0,
      capturesW: record.capturesW ?? 0,
    };
    games = [next, ...games].slice(0, MAX);
    emit();
    return next;
  },

  clear() {
    games = [];
    emit();
  },
};

export function formatAiWhen(at: number): string {
  const d = new Date(at);
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  const dd = `${d.getDate()}`.padStart(2, "0");
  const hh = `${d.getHours()}`.padStart(2, "0");
  const mi = `${d.getMinutes()}`.padStart(2, "0");
  return `${mm}/${dd} ${hh}:${mi}`;
}

export function resultLabel(r: AiGameResult): string {
  switch (r) {
    case "resign":
      return "기권 · AI 승";
    case "win":
      return "흑 승";
    case "lose":
      return "백 승";
    case "draw":
      return "빅에 가까움";
    default:
      return "대국 종료";
  }
}

/** KataGo scoreLead(흑 기준, 덤 포함) → 문구 */
export function formatScoreLead(scoreLead: number | null | undefined): string {
  if (scoreLead == null || Number.isNaN(scoreLead)) return "계가 추정을 못 했어요.";
  const abs = Math.abs(scoreLead);
  if (abs < 0.5) return "거의 비긴 집 차이예요. (덤 포함 추정)";
  if (scoreLead > 0) return `흑 약 ${abs.toFixed(1)}집 승 (덤 포함 추정)`;
  return `백 약 ${abs.toFixed(1)}집 승 (덤 포함 추정)`;
}

export function resultFromScoreLead(scoreLead: number | null | undefined): AiGameResult {
  if (scoreLead == null || Number.isNaN(scoreLead)) return "finished";
  if (Math.abs(scoreLead) < 0.5) return "draw";
  return scoreLead > 0 ? "win" : "lose";
}
