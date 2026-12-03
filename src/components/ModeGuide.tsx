import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HansuMascot } from "@/components/HansuMascot";
import { useCoach } from "@/lib/coach";
import { MODE_GUIDES, type ModeGuideId } from "@/lib/modeGuides";
import { getState, actions, useStore } from "@/lib/store";
import { sfx } from "@/lib/sfx";

/** 첫 방문 시 모드 학습 루프를 안내. 결제/가입 CTA 없음. */
export function ModeGuide({
  mode,
  open,
  onClose,
}: {
  mode: ModeGuideId;
  open: boolean;
  onClose: () => void;
}) {
  const guide = MODE_GUIDES[mode];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-5" role="dialog" aria-modal aria-labelledby={`mode-guide-${mode}`}>
      <button type="button" aria-label="닫기" className="absolute inset-0 bg-black/55 animate-fade-in" onClick={onClose} />
      <div
        className="relative w-full max-w-[360px] animate-pop rounded-[28px] px-5 pb-5 pt-6"
        style={{ backgroundColor: "#1A2C33", border: "2px solid #37464F", boxShadow: "0 16px 40px rgba(0,0,0,0.45)" }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 text-[22px] font-bold leading-none text-[#AEB8BE]"
          aria-label="닫기"
        >
          ×
        </button>

        <div className="flex items-center gap-3 pr-6">
          <HansuMascot size={52} />
          <div className="min-w-0">
            <p id={`mode-guide-${mode}`} className="text-[22px] font-extrabold tracking-tight text-white">
              {guide.title}
            </p>
            <p className="mt-1 break-keep text-[14px] font-semibold leading-snug text-[#AEB8BE]">{guide.subtitle}</p>
          </div>
        </div>

        <ul className="mt-5 space-y-3">
          {guide.points.map((point) => (
            <li key={point} className="flex items-start gap-3">
              <span
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                style={{ backgroundColor: guide.accent }}
                aria-hidden
              >
                ✓
              </span>
              <span className="break-keep pt-0.5 text-[15px] font-extrabold leading-snug text-white">{point}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => {
            sfx.play("tap");
            onClose();
          }}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-2xl text-[17px] font-extrabold text-white transition active:translate-y-[3px]"
          style={{ backgroundColor: guide.accent, boxShadow: `0 4px 0 ${guide.accentDeep}` }}
        >
          {guide.cta}
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** 해당 모드를 처음 열면 안내를 한 번 보여 주고 introSeen에 기록 */
export function useModeGuide(mode: ModeGuideId): {
  open: boolean;
  dismiss: () => void;
} {
  const store = useStore();
  const guide = MODE_GUIDES[mode];
  const seen = !!store.introSeen[guide.seenKey];
  const [open, setOpen] = useState(() => !getState().introSeen[guide.seenKey]);

  useEffect(() => {
    if (seen) setOpen(false);
  }, [seen]);

  return {
    open: open && !seen,
    dismiss: () => {
      actions.markIntroSeen(guide.seenKey);
      setOpen(false);
    },
  };
}

export function CoachTip({
  title,
  line,
  trailing,
}: {
  title?: string;
  line: string;
  trailing?: ReactNode;
}) {
  const coach = useCoach();
  const label = title ?? coach.name;
  return (
    <div className="flex items-start gap-3 px-0.5">
      <HansuMascot size={48} />
      <div
        className="relative min-w-0 flex-1 rounded-2xl px-3.5 py-3"
        style={{ backgroundColor: "#1A2C33", border: "2px solid #37464F" }}
      >
        <span
          className="absolute -left-[7px] top-4 h-3 w-3 rotate-45"
          style={{ backgroundColor: "#1A2C33", borderBottom: "2px solid #37464F", borderLeft: "2px solid #37464F" }}
          aria-hidden
        />
        <p className="text-[12px] font-extrabold text-[#89E219]">{label}</p>
        <p className="mt-1 break-keep text-[15px] font-extrabold leading-snug text-white">{line}</p>
        {trailing}
      </div>
    </div>
  );
}
