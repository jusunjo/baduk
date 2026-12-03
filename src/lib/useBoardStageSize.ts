import { useEffect, useRef, useState } from "react";

/** 남는 영역에 맞춰 정사각 바둑판 한 변(px). 큰 화면일수록 커짐. */
export function useBoardStageSize(maxSide = 720) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSide(Math.floor(Math.min(width, height, maxSide)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxSide]);

  return { stageRef, side };
}
