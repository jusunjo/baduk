import type { StoneColor } from "@/data/curriculum";

export type KataMove =
  | { color: StoneColor; gtp: string; pass?: false }
  | { color: StoneColor; pass: true; gtp?: undefined };

export type KataAnalysis = {
  move: string;
  winrate: number | null;
  scoreLead: number | null;
  visits: number | null;
  /** row-major ownership −1(백)…+1(흑), 길이 size*size */
  ownership: number[] | null;
  usageVisits?: number | null;
};

const base = () => (import.meta.env.VITE_KATAGO_URL?.trim() || "http://localhost:8787").replace(/\/$/, "");

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `katago ${res.status}`);
  return data;
}

export async function fetchKataHealth(): Promise<{ ok: boolean; hasKey: boolean }> {
  const res = await fetch(`${base()}/api/katago/health`);
  if (!res.ok) throw new Error(`katago health ${res.status}`);
  return res.json() as Promise<{ ok: boolean; hasKey: boolean }>;
}

/** AI 착점용 — ownership 없이 빠르게. soft>0이면 약한 후보를 고름 */
export async function fetchKataMove(opts: {
  size: number;
  moves: KataMove[];
  maxVisits?: number;
  soft?: number;
}): Promise<KataAnalysis> {
  return postJson("/api/katago/move", {
    size: opts.size,
    moves: opts.moves,
    maxVisits: opts.maxVisits ?? 50,
    soft: opts.soft ?? 0,
  });
}

/** 계가·영토 추정 */
export async function fetchKataAnalyze(opts: {
  size: number;
  moves: KataMove[];
  maxVisits?: number;
  includeOwnership?: boolean;
}): Promise<KataAnalysis> {
  return postJson("/api/katago/analyze", {
    size: opts.size,
    moves: opts.moves,
    maxVisits: opts.maxVisits ?? 50,
    includeOwnership: opts.includeOwnership !== false,
  });
}

/** ownership 배열 → Board territory prop */
export function ownershipToTerritory(
  ownership: number[] | null | undefined,
  size: number,
): { color: "B" | "W"; points: { x: number; y: number }[] }[] {
  if (!ownership || ownership.length < size * size) return [];
  const B: { x: number; y: number }[] = [];
  const W: { x: number; y: number }[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = ownership[y * size + x] ?? 0;
      if (v >= 0.2) B.push({ x, y });
      else if (v <= -0.2) W.push({ x, y });
    }
  }
  const out: { color: "B" | "W"; points: { x: number; y: number }[] }[] = [];
  if (B.length) out.push({ color: "B", points: B });
  if (W.length) out.push({ color: "W", points: W });
  return out;
}
