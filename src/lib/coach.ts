import { DEFAULT_COACH_ID, getCoach, type Coach, type CoachId } from "@/data/coaches";
import { useStore } from "@/lib/store";

export function useCoach(): Coach {
  const { coachId } = useStore();
  return getCoach(coachId ?? DEFAULT_COACH_ID);
}

export function useCoachId(): CoachId {
  const { coachId } = useStore();
  return coachId ?? DEFAULT_COACH_ID;
}
