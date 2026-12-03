import { getCoach, type CoachId } from "@/data/coaches";
import { useCoach } from "@/lib/coach";

/** 선택된(또는 지정) 코치 얼굴 — 체스닷컴 아바타처럼 */
export function CoachFace({
  size = 56,
  bounce = true,
  className = "",
  coachId,
  alt,
}: {
  size?: number;
  bounce?: boolean;
  className?: string;
  coachId?: CoachId;
  alt?: string;
}) {
  const selected = useCoach();
  const coach = coachId ? getCoach(coachId) : selected;

  return (
    <img
      src={coach.face}
      alt={alt ?? coach.name}
      width={size}
      height={size}
      draggable={false}
      className={`select-none object-contain ${bounce ? "animate-companion-bob" : ""} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
