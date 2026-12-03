import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Board } from "@/components/Board";
import { ModeGuide, useModeGuide } from "@/components/ModeGuide";
import { Reveal, Screen } from "@/components/Screen";
import { applySetup } from "@/lib/board";
import { listConcepts } from "@/lib/practice";
import { useProgress } from "@/lib/progress";
import { sfx } from "@/lib/sfx";

export function PracticePage() {
  const navigate = useNavigate();
  const p = useProgress();
  const practiceGuide = useModeGuide("practice");
  const concepts = useMemo(() => (p.rank ? listConcepts(p.rank.track) : []), [p.rank]);

  if (!p.rank) return null;

  const byChapter = useMemo(() => {
    const map = new Map<string, typeof concepts>();
    for (const c of concepts) {
      const list = map.get(c.chapterTitle) ?? [];
      list.push(c);
      map.set(c.chapterTitle, list);
    }
    return [...map.entries()];
  }, [concepts]);

  const totalProblems = concepts.reduce((n, c) => n + c.problems.length, 0);

  return (
    <Screen nav gray title="문제">
      <ModeGuide mode="practice" open={practiceGuide.open} onClose={practiceGuide.dismiss} />
      <Reveal className="px-1 pt-2">
        <div
          className="rounded-2xl px-4 py-4 text-white"
          style={{ backgroundColor: "#1CB0F6", boxShadow: "0 4px 0 #1899D6" }}
        >
          <p className="text-[13px] font-extrabold text-white/90">패턴 연습</p>
          <p className="mt-0.5 text-[20px] font-extrabold tracking-tight">한 포지션, 한 수</p>
          <p className="mt-1 break-keep text-[13px] font-bold text-white/90">
            개념 {concepts.length}개 · {totalProblems}문항 · 세션 힌트 3회
          </p>
        </div>
      </Reveal>

      {concepts[0]?.problems[0] ? (
        <Reveal order={1} className="mt-3 px-1">
          <button
            type="button"
            onClick={() => {
              sfx.play("start");
              navigate(`/practice/${concepts[0]!.lessonId}/${concepts[0]!.problems[0]!.problemId}`);
            }}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition active:translate-y-[2px]"
            style={{ backgroundColor: "#58CC02", boxShadow: "0 4px 0 #46A302" }}
          >
            <span>
              <span className="block text-[13px] font-extrabold text-white/90">쉬운 한 수부터</span>
              <span className="mt-0.5 block text-[16px] font-extrabold text-white">{concepts[0].title}</span>
            </span>
            <span className="text-[15px] font-extrabold text-white">시작 →</span>
          </button>
        </Reveal>
      ) : null}

      {concepts.length === 0 ? (
        <Reveal order={1} className="mt-10 px-1 text-center">
          <p className="duo-t1 text-[18px] font-extrabold">아직 연습 문제가 없어요</p>
          <p className="duo-t2 mt-2 break-keep text-[14px] font-semibold">개념 레슨이 추가되면 여기에 모여요.</p>
        </Reveal>
      ) : (
        <div className="mt-5 space-y-6 pb-4">
          {byChapter.map(([chapter, list], ci) => (
            <Reveal key={chapter} order={Math.min(ci + 2, 6)} className="px-0.5">
              <p className="duo-t3 mb-2.5 px-1 text-[13px] font-extrabold uppercase tracking-wide">{chapter}</p>
              <ul className="space-y-3">
                {list.map((c) => {
                  const preview = c.problems.find((x) => (x.setup?.length ?? 0) > 0) ?? c.problems[0];
                  const hasSetup = (preview?.setup?.length ?? 0) > 0;
                  return (
                    <li key={c.lessonId}>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.play("tap");
                          navigate(`/practice/${c.lessonId}/${c.problems[0].problemId}`);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition active:translate-y-[2px]"
                        style={{
                          backgroundColor: "#1A2C33",
                          border: "2px solid #37464F",
                          boxShadow: "0 4px 0 #0B1519",
                        }}
                      >
                        {hasSetup && preview ? (
                          <div
                            className="w-[72px] shrink-0 overflow-hidden rounded-xl p-1.5"
                            style={{ background: "linear-gradient(160deg,#f0d4a0,#e8c48a)" }}
                          >
                            <Board
                              size={preview.size}
                              board={applySetup(preview.size, preview.setup)}
                              highlights={preview.highlight}
                              interactive={false}
                              showSize={false}
                              className="max-w-none"
                            />
                          </div>
                        ) : (
                          <span
                            className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-xl"
                            style={{ backgroundColor: "#243830", color: "#89E219" }}
                          >
                            <span className="text-[20px] font-extrabold tabular-nums">{c.problems.length}</span>
                            <span className="text-[11px] font-extrabold">문항</span>
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="duo-t1 block text-[16px] font-extrabold tracking-tight">{c.title}</span>
                          <span className="duo-t2 mt-0.5 block break-keep text-[13px] font-semibold">{c.subtitle}</span>
                          <span
                            className="mt-2 inline-flex items-center rounded-lg px-2 py-1 text-[12px] font-extrabold"
                            style={{ backgroundColor: "#163A4A", color: "#4CC3FF" }}
                          >
                            {c.problems.length}문항 · {c.boardSize}줄
                          </span>
                        </span>
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                          style={{ backgroundColor: "#37464F", color: "#D6DEE2" }}
                          aria-hidden
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                            <path
                              d="M9 6l6 6-6 6"
                              stroke="currentColor"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Reveal>
          ))}
        </div>
      )}
    </Screen>
  );
}
