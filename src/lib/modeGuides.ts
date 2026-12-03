/** Chess.com식 모드 안내 — 결제/가입 유도 없음, 학습 루프만 설명 */

export type ModeGuideId = "learn" | "practice" | "play";

export type ModeGuideCopy = {
  id: ModeGuideId;
  /** store introSeen 키 */
  seenKey: string;
  title: string;
  subtitle: string;
  accent: string;
  accentDeep: string;
  points: string[];
  cta: string;
};

export const MODE_GUIDES: Record<ModeGuideId, ModeGuideCopy> = {
  learn: {
    id: "learn",
    seenKey: "mode:learn",
    title: "배우기",
    subtitle: "한 수씩 따라가며 규칙을 익혀요.",
    accent: "#58CC02",
    accentDeep: "#46A302",
    points: [
      "판 위에서 개념을 배워요",
      "짧은 미션으로 바로 확인해요",
      "경로를 따라 급수를 올려요",
    ],
    cta: "알겠어요",
  },
  practice: {
    id: "practice",
    seenKey: "mode:practice",
    title: "문제",
    subtitle: "패턴을 반복해서 감각을 길러요.",
    accent: "#1CB0F6",
    accentDeep: "#1899D6",
    points: [
      "한 포지션, 한 수에 집중해요",
      "틀려도 바로 다시 풀어요",
      "개념별로 모아 연습해요",
    ],
    cta: "풀어볼게요",
  },
  play: {
    id: "play",
    seenKey: "mode:play",
    title: "AI 대국",
    subtitle: "배운 수를 실전에서 써 봐요.",
    accent: "#FF9600",
    accentDeep: "#E07E00",
    points: [
      "내 급수에 맞는 세기부터",
      "짧게 두며 감을 익혀요",
      "막히면 배우기·문제로 돌아와요",
    ],
    cta: "한 판 둘게요",
  },
};
