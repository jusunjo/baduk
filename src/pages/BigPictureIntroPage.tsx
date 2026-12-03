import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CoachFace } from "@/components/CoachFace";
import { PrimaryButton } from "@/components/Screen";
import { TerritoryAnim } from "@/components/concept/TerritoryAnim";
import { courseLessonsFlat } from "@/data/path";
import { useCoach } from "@/lib/coach";
import { sfx } from "@/lib/sfx";
import { actions, useStore } from "@/lib/store";

const SEEN_KEY = "big-picture-v1";
const TOTAL = 4;

// ── 슬라이드 1: 울타리 미니 SVG ──
function WallAnim() {
  const G = [20, 50, 80, 110, 140];
  const black = [[80, 20], [80, 50], [80, 80], [20, 80], [50, 80]];
  return (
    <svg viewBox="0 0 170 170" xmlns="http://www.w3.org/2000/svg" className="w-full" aria-hidden>
      <rect x="5" y="5" width="160" height="160" rx="8" fill="#D4A96A" stroke="#8B6914" strokeWidth="1.5" />
      {G.map((pos) => (
        <g key={pos}>
          <line x1={pos} y1={G[0]} x2={pos} y2={G[4]} stroke="#8B6914" strokeWidth="0.8" />
          <line x1={G[0]} y1={pos} x2={G[4]} y2={pos} stroke="#8B6914" strokeWidth="0.8" />
        </g>
      ))}
      <rect x="20" y="20" width="60" height="60" fill="rgba(20,20,20,0.4)" stroke="#89E219" strokeWidth="2" strokeDasharray="4 2" rx="2" />
      {black.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="11" fill="#1A1A1A" stroke="#555" strokeWidth="1" />
      ))}
      <text x="50" y="55" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#89E219">내 집</text>
    </svg>
  );
}

// ── 슬라이드 2: 흑/백 집 대결 ──
function VersusAnim() {
  return (
    <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" className="w-full" aria-hidden>
      {/* 흑 집 영역 */}
      <circle cx="60" cy="88" r="52" fill="rgba(20,20,20,0.28)" stroke="#89E219" strokeWidth="1.5" strokeDasharray="5 3" />
      {/* 백 집 영역 */}
      <circle cx="140" cy="88" r="52" fill="rgba(76,195,255,0.12)" stroke="#4CC3FF" strokeWidth="1.5" strokeDasharray="5 3" />
      {/* 흑돌 */}
      <circle cx="60" cy="84" r="33" fill="#1A1A1A" stroke="#555" strokeWidth="1.5" />
      <text x="60" y="80" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#89E219">흑</text>
      <text x="60" y="95" textAnchor="middle" fontSize="9" fill="#89E219">내 집</text>
      {/* 백돌 */}
      <circle cx="140" cy="84" r="33" fill="#F5F7FA" stroke="#B0BAC4" strokeWidth="1.5" />
      <text x="140" y="80" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#4CC3FF">백</text>
      <text x="140" y="95" textAnchor="middle" fontSize="9" fill="#4CC3FF">내 집</text>
      {/* VS */}
      <text x="100" y="93" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#7A8A90">VS</text>
      {/* 집 개수 */}
      <text x="60" y="158" textAnchor="middle" fontSize="26" fontWeight="black" fill="#89E219">11</text>
      <text x="60" y="174" textAnchor="middle" fontSize="10" fill="#89E219">집</text>
      <text x="140" y="158" textAnchor="middle" fontSize="26" fontWeight="black" fill="#4CC3FF">9</text>
      <text x="140" y="174" textAnchor="middle" fontSize="10" fill="#4CC3FF">집</text>
      {/* 결과 */}
      <text x="100" y="196" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#89E219">흑 승리!</text>
    </svg>
  );
}

// ── 진행 도트 ──
function ProgressDots({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: TOTAL }).map((_, i) => (
        <div
          key={i}
          className="rounded-full transition-all duration-300"
          style={{
            width: i === current ? 22 : 8,
            height: 8,
            backgroundColor: i === current ? "#89E219" : "#37464F",
          }}
        />
      ))}
    </div>
  );
}

// ── 슬라이드 데이터 ──
const SLIDES = [
  {
    visual: <TerritoryAnim />,
    title: "바둑은 땅 따기 게임이에요",
    body: "흑과 백이 번갈아 돌을 두면서 더 많은 땅을 차지하면 이겨요.",
    accent: "집이 많은 쪽이 이겨요!",
  },
  {
    visual: <WallAnim />,
    title: "돌이 경계선이 돼요",
    body: "돌을 이어 두면 울타리가 만들어지고, 그 안쪽이 내 집이 돼요.",
    accent: "연결할수록 더 넓은 집!",
  },
  {
    visual: <VersusAnim />,
    title: "싸우는 게 아니라 짓는 거예요",
    body: "흑도 집을 짓고, 백도 집을 짓고, 마지막에 더 넓게 지은 쪽이 이겨요.",
    accent: "지금 어색해도 괜찮아요!",
  },
  {
    visual: null, // 슬라이드 3은 코치가 대신
    title: null,
    body: null,
    accent: null,
  },
] as const;

export function BigPictureIntroPage() {
  const navigate = useNavigate();
  const { introSeen } = useStore();
  const coach = useCoach();
  const [slide, setSlide] = useState(0);
  const [animKey, setAnimKey] = useState(0);

  // 이미 봤으면 첫 미션으로 바로 이동
  useEffect(() => {
    if (introSeen[SEEN_KEY]) {
      const first = courseLessonsFlat()[0]?.lesson;
      navigate(first ? `/mission/${first.id}` : "/", { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goNext = () => {
    sfx.play("tap");
    if (slide < TOTAL - 1) {
      setSlide((s) => s + 1);
      setAnimKey((k) => k + 1);
    }
  };

  const finish = () => {
    sfx.play("start");
    actions.markIntroSeen(SEEN_KEY);
    const first = courseLessonsFlat()[0]?.lesson;
    navigate(first ? `/mission/${first.id}` : "/", { replace: true });
  };

  const isLast = slide === TOTAL - 1;
  const current = SLIDES[slide];

  return (
    <div
      className="duo-night fixed inset-0 flex flex-col"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-5">
        {/* 진행 도트 */}
        <div className="pt-5 pb-3">
          <ProgressDots current={slide} />
        </div>

        {/* 비주얼 영역 */}
        <div
          key={animKey}
          className="flex flex-1 animate-fade-in flex-col items-center justify-center gap-6"
          style={{ animationDuration: "300ms" }}
        >
          {/* 비주얼 — vmin 기반 반응형 크기 */}
          <div className="flex w-full items-center justify-center">
            <div style={{ width: "clamp(180px, 60vmin, 300px)" }}>
              {isLast ? (
                <div
                  className="flex items-center justify-center"
                  style={{ height: "clamp(180px, 60vmin, 300px)" }}
                >
                  <CoachFace size={130} bounce />
                </div>
              ) : (
                current.visual
              )}
            </div>
          </div>

          {/* 텍스트 카드 */}
          {isLast ? (
            // 슬라이드 3: 코치 말풍선
            <div className="w-full max-w-[340px]">
              <div className="relative rounded-2xl bg-[#202F36] px-5 py-4 ring-2 ring-[#37464F]">
                <span
                  className="absolute left-1/2 top-[-8px] h-4 w-4 -translate-x-1/2 rotate-45 bg-[#202F36] ring-2 ring-[#37464F]"
                  aria-hidden
                />
                <p className="relative text-center text-[16px] font-extrabold leading-snug text-white break-keep">
                  어렵게 생각하지 마요!
                </p>
                <p className="relative mt-2 text-center break-keep text-[14px] font-semibold leading-relaxed text-[#D6DEE2]">
                  돌 하나씩, {coach.name}가 옆에서 같이 해 드릴게요.
                </p>
                <p className="relative mt-2 text-center text-[15px] font-extrabold text-[#89E219]">
                  준비됐으면 시작해요!
                </p>
              </div>
            </div>
          ) : (
            // 슬라이드 0-2: 일반 카드
            <div className="w-full max-w-[340px]">
              <div className="rounded-2xl bg-[#202F36] px-5 py-4 ring-2 ring-[#37464F]">
                <p className="text-[20px] font-extrabold leading-snug text-white break-keep">
                  {current.title}
                </p>
                <p className="mt-2 break-keep text-[14px] font-semibold leading-relaxed text-[#D6DEE2]">
                  {current.body}
                </p>
                {current.accent && (
                  <p className="mt-2 text-[15px] font-extrabold text-[#89E219] break-keep">
                    {current.accent}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 버튼 영역 */}
        <div className="shrink-0 space-y-2 border-t-2 border-[#1E2D34] pb-4 pt-4">
          <PrimaryButton night onClick={isLast ? finish : goNext}>
            {isLast ? "지금 시작하기" : "다음"}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
