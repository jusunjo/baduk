import { useEffect, useState } from "react";
import { CoachFace } from "@/components/CoachFace";
import { PrimaryButton } from "@/components/Screen";
import { TerritoryAnim } from "@/components/concept/TerritoryAnim";
import { getCoach, type CoachId } from "@/data/coaches";
import { haptic } from "@/lib/native";
import { sfx } from "@/lib/sfx";

/**
 * 히어로 보드 레이아웃:
 * 진행바 → (코드)바둑판 크게 → 코치+말풍선 → 다음
 * 바둑판은 AI가 아니라 TerritoryAnim(코드).
 */
export function CoachTerritoryCutscene({
  coachId,
  onDone,
}: {
  coachId: CoachId;
  onDone: () => void;
}) {
  const coach = getCoach(coachId);
  const lines = coach.territoryLines;
  const [idx, setIdx] = useState(0);
  const [enter, setEnter] = useState(false);
  const last = idx >= lines.length - 1;
  const line = lines[idx]!;

  useEffect(() => {
    setEnter(false);
    const t = window.setTimeout(() => setEnter(true), 30);
    return () => window.clearTimeout(t);
  }, [idx]);

  const next = () => {
    haptic.tap();
    if (!last) {
      sfx.play("tap");
      setIdx((v) => v + 1);
      return;
    }
    sfx.play("start");
    onDone();
  };

  return (
    <div
      className="duo-night fixed inset-0 z-[55] flex flex-col"
      role="dialog"
      aria-label={`${coach.name}의 집 설명`}
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex h-full w-full max-w-[520px] flex-col px-5">
        {/* 상단: 브랜드 + 진행 */}
        <div className="flex shrink-0 items-center justify-between pt-3 pb-2">
          <p className="text-[15px] font-extrabold tracking-tight text-white">한수</p>
          <p className="text-[12px] font-bold text-[#AEB8BE]">
            {coach.name} · {idx + 1}/{lines.length}
          </p>
        </div>
        <div className="mb-3 h-2 overflow-hidden rounded-full" style={{ backgroundColor: "#37464F" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${((idx + 1) / lines.length) * 100}%`,
              backgroundColor: "#58CC02",
            }}
          />
        </div>

        {/* 히어로: 코드 바둑판 */}
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
          <div
            className="absolute inset-[8%] -z-10 rounded-full opacity-25 blur-3xl"
            style={{ background: "radial-gradient(ellipse, #58CC02 0%, transparent 70%)" }}
            aria-hidden
          />
          <div
            className={`w-full max-w-[min(92%,340px)] transition-all duration-500 ${
              enter ? "scale-100 opacity-100" : "scale-[0.97] opacity-0"
            }`}
          >
            <div
              className="overflow-hidden rounded-[22px] p-2.5"
              style={{
                backgroundColor: "#1A2C33",
                border: "2px solid #37464F",
                boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
              }}
            >
              <TerritoryAnim fast={idx === 0} className="w-full" />
            </div>
          </div>

          {/* 코치 + 말풍선 — 판 아래 겹치듯 */}
          <div
            className={`relative z-10 -mt-2 flex w-full max-w-[360px] items-end gap-2.5 px-1 transition-all duration-500 ${
              enter ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
            }`}
          >
            <CoachFace coachId={coachId} size={92} bounce className="shrink-0 drop-shadow-xl" />
            <div
              className="relative mb-2 min-w-0 flex-1 rounded-2xl px-3.5 py-3"
              style={{ backgroundColor: "#243830", border: "2px solid #58CC02" }}
            >
              <span
                className="absolute -left-[7px] bottom-5 h-3 w-3 rotate-45"
                style={{
                  backgroundColor: "#243830",
                  borderBottom: "2px solid #58CC02",
                  borderLeft: "2px solid #58CC02",
                }}
                aria-hidden
              />
              <p className="text-[11px] font-extrabold tracking-wide text-[#89E219]">{coach.name}</p>
              <p
                key={line}
                className="mt-1 break-keep text-[15px] font-extrabold leading-snug text-white sm:text-[16px]"
              >
                {line}
              </p>
            </div>
          </div>
        </div>

        <div className="shrink-0 pt-3 pb-4">
          <PrimaryButton night onClick={next}>
            {last ? "알겠어요, 시작!" : "다음"}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
