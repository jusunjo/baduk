import { useSyncExternalStore } from "react";

/** 브라우저 세션당 힌트 사용 한도 */
export const HINT_BUDGET = 3;

let used = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getHintRemaining() {
  return Math.max(0, HINT_BUDGET - used);
}

export function canUseHint() {
  return used < HINT_BUDGET;
}

/** 성공 시 true. 이미 소진이면 false */
export function consumeHint() {
  if (used >= HINT_BUDGET) return false;
  used += 1;
  emit();
  return true;
}

export function useHintBudget() {
  const remaining = useSyncExternalStore(
    (onStoreChange) => {
      listeners.add(onStoreChange);
      return () => listeners.delete(onStoreChange);
    },
    getHintRemaining,
    getHintRemaining,
  );
  return { remaining, canUse: remaining > 0, total: HINT_BUDGET };
}
