import { CoachFace } from "@/components/CoachFace";
import type { CoachId } from "@/data/coaches";

/** 학습 코치 얼굴 (온보딩에서 고른 캐릭터) */
export function HansuMascot({
  size = 56,
  bounce = true,
  className = "",
  coachId,
}: {
  size?: number;
  bounce?: boolean;
  className?: string;
  coachId?: CoachId;
}) {
  return <CoachFace size={size} bounce={bounce} className={className} coachId={coachId} />;
}
