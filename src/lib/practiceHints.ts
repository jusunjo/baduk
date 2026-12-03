import type { PracticeItem } from "@/lib/practice";
import type { Grid } from "@/lib/board";
import { resolveAnswer } from "@/lib/board";

/** 판 위 힌트: 정답 칸만 */
export function softHintPoints(item: PracticeItem, board: Grid) {
  const resolved = resolveAnswer(item.answer, board);
  if (resolved === "any") return [];
  return resolved.filter((p) => !board[p.y]?.[p.x]);
}
