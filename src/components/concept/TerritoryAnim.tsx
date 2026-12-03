/** 집짓기 — 7x7 보드 위에 흑/백 영토가 색칠되는 SVG 애니메이션 */
export function TerritoryAnim({ className = "", fast = false }: { className?: string; fast?: boolean }) {
  // 7x7 그리드 좌표 (spacing=25, 시작=25)
  const G = [25, 50, 75, 100, 125, 150, 175];

  // 흑돌 위치 (경계선 + 귀 채우기)
  const black = [
    // 귀 안쪽
    [25, 25], [50, 25], [75, 25],
    [25, 50],
    [25, 75],
    // 경계
    [100, 25], [100, 50], [100, 75],
    [25, 100], [50, 100], [75, 100],
  ];

  // 백돌 위치
  const white = [
    // 귀 안쪽
    [175, 175], [150, 175], [125, 175],
    [175, 150],
    [175, 125],
    // 경계
    [100, 125], [100, 150], [100, 175],
    [125, 100], [150, 100], [175, 100],
  ];

  return (
    <svg
      viewBox="0 0 210 210"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full ${className}`}
      aria-hidden
    >
      {/* 보드 배경 */}
      <rect x="5" y="5" width="200" height="200" rx="10" fill="#D4A96A" stroke="#8B6914" strokeWidth="1.5" />

      {/* 격자선 */}
      {G.map((pos) => (
        <g key={pos}>
          <line x1={pos} y1={G[0]} x2={pos} y2={G[6]} stroke="#8B6914" strokeWidth="0.8" />
          <line x1={G[0]} y1={pos} x2={G[6]} y2={pos} stroke="#8B6914" strokeWidth="0.8" />
        </g>
      ))}

      {/* 화점 */}
      {[[75,75],[125,75],[100,100],[75,125],[125,125]].map(([cx,cy]) => (
        <circle key={`h-${cx}-${cy}`} cx={cx} cy={cy} r="2.5" fill="#8B6914" />
      ))}

      {/* 흑 집 영역 — 왼쪽 위 (terr-black wipe 애니) */}
      <rect
        className={fast ? "terr-black terr-fast" : "terr-black"}
        x="25" y="25" width="75" height="75"
        fill="rgba(20,20,20,0.42)"
        stroke="#89E219"
        strokeWidth="2"
        strokeDasharray="5 3"
        rx="3"
      />

      {/* 백 집 영역 — 오른쪽 아래 (terr-white wipe 애니) */}
      <rect
        className={fast ? "terr-white terr-fast" : "terr-white"}
        x="100" y="100" width="75" height="75"
        fill="rgba(76,195,255,0.18)"
        stroke="#4CC3FF"
        strokeWidth="2"
        strokeDasharray="5 3"
        rx="3"
      />

      {/* 흑돌 */}
      {black.map(([cx, cy]) => (
        <circle
          key={`b-${cx}-${cy}`}
          cx={cx} cy={cy} r="10"
          fill="#1A1A1A"
          stroke="#555"
          strokeWidth="1"
        />
      ))}

      {/* 백돌 */}
      {white.map(([cx, cy]) => (
        <circle
          key={`w-${cx}-${cy}`}
          cx={cx} cy={cy} r="10"
          fill="#F5F7FA"
          stroke="#B0BAC4"
          strokeWidth="1"
        />
      ))}

      {/* 집 레이블 */}
      <text
        className={fast ? "terr-label terr-fast" : "terr-label"}
        x="62"
        y="62"
        textAnchor="middle"
        fontSize="11"
        fontWeight="bold"
        fill="#89E219"
      >
        흑 집
      </text>
      <text
        className={fast ? "terr-label terr-fast" : "terr-label"}
        x="137"
        y="137"
        textAnchor="middle"
        fontSize="11"
        fontWeight="bold"
        fill="#4CC3FF"
      >
        백 집
      </text>
    </svg>
  );
}
