import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { CoachFace } from "@/components/CoachFace";
import { CoachTerritoryCutscene } from "@/components/CoachTerritoryCutscene";
import { GameStart } from "@/components/GameStart";
import { Logo } from "@/components/Logo";
import { PrimaryButton, Reveal, SecondaryButton, Headline } from "@/components/Screen";
import { TerritoryAnim } from "@/components/concept/TerritoryAnim";
import { COACHES, DEFAULT_COACH_ID, getCoach, type CoachId } from "@/data/coaches";
import { courseLessonsFlat } from "@/data/path";
import { haptic } from "@/lib/native";
import { getRank } from "@/lib/ranks";
import { sfx } from "@/lib/sfx";
import { actions } from "@/lib/store";

const NIGHT = "#131F24";
const BIG_PICTURE_SEEN = "big-picture-v1";

export function WelcomePage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"intro" | "coach" | "lesson" | "boot">("intro");
  const [coachId, setCoachId] = useState<CoachId | null>(null);

  const rank = getRank("g30");
  const coach = getCoach(coachId ?? DEFAULT_COACH_ID);

  useEffect(() => {
    const root = document.documentElement;
    const prevBg = root.style.backgroundColor;
    const meta = document.querySelector('meta[name="theme-color"]');
    const prevTheme = meta?.getAttribute("content") ?? "";
    root.style.backgroundColor = NIGHT;
    document.body.style.backgroundColor = NIGHT;
    meta?.setAttribute("content", NIGHT);
    return () => {
      root.style.backgroundColor = prevBg;
      document.body.style.backgroundColor = "";
      if (meta) meta.setAttribute("content", prevTheme || "#F7F7F7");
    };
  }, []);

  const finishBoot = useCallback(() => {
    actions.completeOnboarding("g30", null, coachId ?? DEFAULT_COACH_ID);
    // 코치 풀 레슨에서 이미 ‘집=승리’를 배웠으니 big-picture 스킵
    actions.markIntroSeen(BIG_PICTURE_SEEN);
    const first = courseLessonsFlat()[0]?.lesson;
    navigate(first ? `/mission/${first.id}` : "/", { replace: true });
  }, [coachId, navigate]);

  if (step === "boot") {
    return (
      <GameStart
        boardSize={rank.boardSize}
        track={rank.track}
        rankLabel={rank.label}
        coachName={coach.name}
        coachId={coachId ?? DEFAULT_COACH_ID}
        onDone={finishBoot}
      />
    );
  }

  if (step === "lesson" && coachId) {
    return (
      <CoachTerritoryCutscene
        coachId={coachId}
        onDone={() => {
          sfx.play("start");
          setStep("boot");
        }}
      />
    );
  }

  if (step === "intro") {
    return <TitleScreen onStart={() => setStep("coach")} />;
  }

  // ── 코치 선택 ──
  return (
    <Shell>
      <div className="flex min-h-0 flex-1 flex-col">
        <Reveal>
          <Headline night>{"누가 옆에서\n가르쳐 줄까요?"}</Headline>
        </Reveal>
        <Reveal order={1}>
          <p className="duo-t2 mt-3 shrink-0 break-keep text-[15px] font-semibold leading-relaxed">
            미션과 연습에서 계속 같이해요.
          </p>
        </Reveal>

        <Reveal order={2} className="mt-4 shrink-0">
          <div className="flex items-start gap-3">
            {coachId ? (
              <CoachFace coachId={coachId} size={72} bounce />
            ) : (
              <div
                className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: "#1A2C33", border: "2px dashed #37464F" }}
                aria-hidden
              >
                <span className="text-[28px] font-black text-[#37464F]">?</span>
              </div>
            )}
            <div
              className="relative min-w-0 flex-1 rounded-2xl px-3.5 py-3"
              style={{
                backgroundColor: coachId ? "#243830" : "#1A2C33",
                border: coachId ? "2px solid #58CC02" : "2px solid #37464F",
              }}
            >
              <span
                className="absolute -left-[7px] top-6 h-3 w-3 rotate-45"
                style={{
                  backgroundColor: coachId ? "#243830" : "#1A2C33",
                  borderBottom: coachId ? "2px solid #58CC02" : "2px solid #37464F",
                  borderLeft: coachId ? "2px solid #58CC02" : "2px solid #37464F",
                }}
                aria-hidden
              />
              {coachId ? (
                <p key={coach.id} className="break-keep text-[17px] font-extrabold leading-snug text-white">
                  {coach.name}
                </p>
              ) : (
                <p className="break-keep text-[15px] font-extrabold leading-snug text-[#AEB8BE]">
                  아래 코치 중 한 명을 골라 주세요.
                </p>
              )}
            </div>
          </div>
        </Reveal>

        <Reveal order={3} className="mt-5 min-h-0 flex-1 overflow-y-auto pb-2">
          <div className="grid grid-cols-3 gap-2.5">
            {COACHES.map((c) => {
              const on = c.id === coachId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    haptic.tap();
                    sfx.play("tap");
                    setCoachId(c.id);
                  }}
                  aria-pressed={on}
                  className="flex flex-col items-center rounded-2xl px-1.5 py-2.5 transition active:scale-[0.97]"
                  style={{
                    backgroundColor: on ? "rgba(88,204,2,0.16)" : "#1A2C33",
                    boxShadow: on ? "inset 0 0 0 2px #58CC02" : "inset 0 0 0 2px #37464F",
                  }}
                >
                  <CoachFace coachId={c.id} size={64} bounce={on} />
                  <span
                    className="mt-1.5 text-[14px] font-extrabold"
                    style={{ color: on ? "#89E219" : "#FFFFFF" }}
                  >
                    {c.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>
      </div>
      <Footer>
        <div className="flex gap-2">
          <div className="w-[38%]">
            <SecondaryButton night onClick={() => setStep("intro")}>
              이전
            </SecondaryButton>
          </div>
          <PrimaryButton
            night
            disabled={!coachId}
            onClick={() => {
              if (!coachId) return;
              haptic.tap();
              sfx.play("tap");
              setStep("lesson");
            }}
          >
            {coachId ? `${coach.name}랑 계속` : "코치를 골라 주세요"}
          </PrimaryButton>
        </div>
      </Footer>
    </Shell>
  );
}

// ── 타이틀 화면 ──
function TitleScreen({ onStart }: { onStart: () => void }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 60);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <Shell>
      <div
        className={`flex min-h-0 flex-1 flex-col transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
      >
        {/* 로고 */}
        <div className="flex shrink-0 items-center gap-2 pb-1 pt-1">
          <Logo size={26} />
          <span className="font-display text-[17px] font-extrabold tracking-tight text-white">한수</span>
        </div>

        {/* 히어로 보드 */}
        <div className="flex min-h-0 flex-1 items-center justify-center py-3">
          <div
            className="relative"
            style={{ width: "clamp(200px, 60vmin, 320px)" }}
          >
            {/* 보드 뒤 글로우 */}
            <div
              className="absolute inset-0 -z-10 rounded-full opacity-30 blur-3xl"
              style={{ background: "radial-gradient(ellipse, #58CC02 0%, transparent 70%)" }}
              aria-hidden
            />
            <TerritoryAnim className="drop-shadow-xl" />
          </div>
        </div>

        {/* 텍스트 */}
        <div className="shrink-0 pb-5">
          <h1 className="break-keep text-[28px] font-extrabold leading-tight tracking-tight text-white">
            바둑은<br />집 짓기 게임이에요
          </h1>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#89E219]">
            집이 많은 쪽이 이겨요!
          </p>
          <p className="mt-2 break-keep text-[14px] font-semibold leading-relaxed text-[#7A8A90]">
            규칙은 10분이면 다 배울 수 있어요.
          </p>
        </div>
      </div>

      <Footer>
        <PrimaryButton
          night
          onClick={() => {
            haptic.tap();
            sfx.play("start");
            onStart();
          }}
        >
          무료로 시작하기
        </PrimaryButton>
      </Footer>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="duo-night fixed inset-0 -z-10" aria-hidden />
      <div className="relative mx-auto flex h-[100dvh] max-h-[100dvh] w-full max-w-[520px] flex-col overflow-hidden px-5 pt-[max(12px,env(safe-area-inset-top))]">
        <main className="relative z-10 flex min-h-0 flex-1 flex-col pb-[calc(7.25rem+env(safe-area-inset-bottom))] pt-4">
          {children}
        </main>
      </div>
    </>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40"
      style={{ backgroundColor: "#131F24", borderTop: "2px solid #37464F" }}
    >
      <div className="mx-auto w-full max-w-[520px] px-5 pb-[max(24px,calc(env(safe-area-inset-bottom)+12px))] pt-4">
        {children}
      </div>
    </div>
  );
}
