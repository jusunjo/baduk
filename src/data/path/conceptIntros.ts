import type { ConceptIntro } from "./types";

/** 따내기 — 출구를 다 막으면 나가지 못한다 */
export const CAPTURE_INTRO: ConceptIntro = {
  id: "capture",
  metaphorTitle: "출구를 다 막아요",
  metaphorBody: "방 안의 친구는 문이 하나씩 막히면, 결국 밖으로 나올 수 없어요.",
  bridgeText: "바둑에서도 숨구멍을 다 막으면 돌을 따내요.",
  animation: "capture-doors",
};

/** 돌 놓기 — 땅 따기 게임의 시작 */
export const PLACEMENT_INTRO: ConceptIntro = {
  id: "placement",
  metaphorTitle: "바둑판은 빈 땅이에요",
  metaphorBody: "교차점 어디든 돌을 놓을 수 있어요. 흑백이 번갈아 두면서 더 많은 땅을 차지해요.",
  bridgeText: "돌을 어디에 두느냐가 집의 크기를 결정해요.",
  animation: "none",
};

/** 두 눈 — 창문이 두 개 있어야 살 수 있다 */
export const EYES_INTRO: ConceptIntro = {
  id: "two-eyes",
  metaphorTitle: "창문이 두 개 있어야 해요",
  metaphorBody: "창문이 하나뿐인 방은 상대가 막을 수 있어요. 두 개는 한 번에 막을 수 없어요.",
  bridgeText: "두 눈이 있는 돌 덩어리는 절대 잡히지 않아요.",
  animation: "capture-doors",
};
