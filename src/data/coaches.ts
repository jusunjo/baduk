export type CoachId = "haru" | "sai" | "aki" | "mori" | "toya" | "yuna";

export type Coach = {
  id: CoachId;
  name: string;
  animal: string;
  tag: string;
  pitch: string;
  /** 집 설명 온보딩 말풍선 (히어로 보드 레이아웃) */
  territoryLines: [string, string, string];
  tipStyle: string;
  face: string;
};

/** 고스트 바둑왕 애니 톤 코치 — 얼굴로 고르고 학습 내내 같이 */
export const COACHES: Coach[] = [
  {
    id: "haru",
    name: "하루",
    animal: "소년",
    tag: "빠른 한 수",
    pitch: "한 수만 보면 돼요. 제가 옆에서 짚어 줄게요!",
    territoryLines: [
      "울타리 안 빈칸이 집이에요.",
      "돌로 울타리를 지으면, 안쪽이 내 땅이에요.",
      "마지막에 빈칸을 세어 더 많은 쪽이 이겨요!",
    ],
    tipStyle: "짧고 또렷하게",
    face: "/coaches/coach-face-haru.png",
  },
  {
    id: "sai",
    name: "사이",
    animal: "영령",
    tag: "깊은 수읽기",
    pitch: "서두르지 말아요. 좋은 자리는 조용히 보여요.",
    territoryLines: [
      "서두르지 말아요. 빈칸이 집이에요.",
      "돌은 울타리. 이어 붙이면 안을 지킬 수 있어요.",
      "집(빈칸)을 세어 비교하면, 승패가 보여요.",
    ],
    tipStyle: "차분한 설명",
    face: "/coaches/coach-face-sai.png",
  },
  {
    id: "aki",
    name: "아키",
    animal: "소녀",
    tag: "쿨한 감각",
    pitch: "뻔한 자리? 한 번 더 의심해요.",
    territoryLines: [
      "돌로 울타리 치고, 안을 가져가요.",
      "흑도 백도 똑같이 집을 지어요.",
      "세어 봐요. 집이 더 많으면 이겨요.",
    ],
    tipStyle: "날카로운 힌트",
    face: "/coaches/coach-face-aki.png",
  },
  {
    id: "mori",
    name: "모리",
    animal: "스승",
    tag: "든든한 지도",
    pitch: "크게 한 방보다, 튼튼하게. 천천히 같이 가요.",
    territoryLines: [
      "천천히요. 울타리 안의 땅이 집입니다.",
      "돌을 이어 울타리를 만들면 그 안이 집입니다.",
      "끝에는 집을 세어, 더 넓은 쪽이 승리합니다.",
    ],
    tipStyle: "든든한 응원",
    face: "/coaches/coach-face-mori.png",
  },
  {
    id: "toya",
    name: "토야",
    animal: "라이벌",
    tag: "열정",
    pitch: "지금 이 수가 제일 재밌어요. 같이 맞춰 봐요!",
    territoryLines: [
      "집 세어 봐요! 더 많으면 이겨요!",
      "울타리 치고 안쪽 빈칸을 먹는 게임이야!",
      "흑·백 집 비교 → 많은 쪽이 승리!",
    ],
    tipStyle: "열정적인 코멘트",
    face: "/coaches/coach-face-toya.png",
  },
  {
    id: "yuna",
    name: "유나",
    animal: "프로",
    tag: "균형",
    pitch: "흑과 백, 둘 다 중요해요. 가운데를 같이 잡아 봐요.",
    territoryLines: [
      "흑도 백도 집을 지어요. 마지막에 비교해요.",
      "돌은 울타리, 안의 빈칸이 집이에요.",
      "집의 넓이로 승부를 가려요.",
    ],
    tipStyle: "균형 잡힌 코멘트",
    face: "/coaches/coach-face-yuna.png",
  },
];

export const DEFAULT_COACH_ID: CoachId = "haru";

export function getCoach(id: CoachId | null | undefined): Coach {
  return COACHES.find((c) => c.id === id) ?? COACHES[0]!;
}
