/** AI 대국·KataGo 공통 규칙 상수 (OGS 봇전과 같이 중국식 계가) */
export const GO_RULES = "chinese" as const;

export function komiForSize(size: number): number {
  if (size >= 19) return 7.5;
  return 6.5;
}
