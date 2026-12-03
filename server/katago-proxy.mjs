/**
 * Read19 KataGo 프록시 — API 키를 브라우저에 노출하지 않음.
 * 실행: npm run katago  (기본 포트 8787)
 */
import http from "node:http";

const PORT = Number(process.env.KATAGO_PROXY_PORT || 8787);
const API_KEY = (process.env.READ19_API_KEY || "").trim();
const READ19 = "https://read19.com/v1/analyze";
const ALLOW_ORIGIN = process.env.KATAGO_CORS_ORIGIN || "http://localhost:43212";

function komiForSize(size) {
  return Number(size) >= 19 ? 7.5 : 6.5;
}

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": ALLOW_ORIGIN,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(json);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function toKataMoves(moves) {
  if (!Array.isArray(moves)) return [];
  return moves.map((m) => {
    const color = m.color === "W" ? "W" : "B";
    if (m.pass) return [color, "pass"];
    if (typeof m.gtp === "string" && m.gtp) return [color, m.gtp];
    throw new Error("each move needs gtp or pass");
  });
}

function isPassMove(m) {
  return typeof m?.move === "string" && m.move.toLowerCase() === "pass";
}

/** soft 0=최강만, 1=후보 풀에서 거의 균등 샘플 (초급용) */
function pickSoftMove(moveInfos, soft) {
  const sorted = [...moveInfos].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  if (!sorted.length) return "pass";
  const s = Math.max(0, Math.min(1, Number(soft) || 0));
  // 엔진이 진짜로 패스가 최선일 때만 패스 (초급 soft 샘플에 pass가 섞이면 뜬금 패스함)
  if (s <= 0.01) {
    const m = sorted[0]?.move;
    return typeof m === "string" ? m : "pass";
  }
  // 1등이 패스면 계가용으로 패스. 그 외 soft 샘플에서는 패스 제외(초반 뜬금 패스 방지)
  if (isPassMove(sorted[0])) return "pass";
  const stones = sorted.filter((m) => !isPassMove(m));
  const baseList = stones.length ? stones : sorted;
  if (!stones.length) return "pass";
  const poolSize = Math.max(1, Math.min(baseList.length, Math.round(1 + s * 16)));
  let pool = baseList.slice(0, poolSize);
  // 아주 약할 때는 1등 후보를 자주 건너뛰어 실수처럼 보이게
  if (s >= 0.8 && pool.length > 2 && Math.random() < s * 0.7) {
    pool = pool.slice(1);
  }
  const temp = 0.35 + s * 2.8;
  const weights = pool.map((m, i) => {
    const prior = typeof m.prior === "number" ? m.prior : null;
    const visits = typeof m.visits === "number" ? m.visits : null;
    const base = prior != null && prior > 0 ? prior : visits != null && visits > 0 ? visits : 1 / (i + 1);
    return Math.pow(Math.max(base, 1e-8), 1 / temp);
  });
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let r = Math.random() * sum;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      const m = pool[i]?.move;
      return typeof m === "string" ? m : "pass";
    }
  }
  const last = pool[pool.length - 1]?.move;
  return typeof last === "string" ? last : "pass";
}

function pickAnalysis(payload, soft = 0) {
  const root = Array.isArray(payload?.results) ? payload.results[0] : payload;
  const moveInfos = root?.moveInfos ?? root?.move_infos ?? [];
  const rootInfo = root?.rootInfo ?? root?.root_info ?? {};
  const move = pickSoftMove(moveInfos, soft);
  const ownership = root?.ownership ?? root?.ownershipMap ?? null;
  return {
    move: typeof move === "string" ? move : "pass",
    winrate: typeof rootInfo.winrate === "number" ? rootInfo.winrate : null,
    scoreLead: typeof rootInfo.scoreLead === "number" ? rootInfo.scoreLead : null,
    visits: typeof rootInfo.visits === "number" ? rootInfo.visits : null,
    ownership: Array.isArray(ownership) ? ownership : null,
    usageVisits: payload?.usage?.visits ?? null,
  };
}

async function callRead19(query) {
  const res = await fetch(READ19, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    const err = new Error(`Read19 non-JSON (${res.status}): ${text.slice(0, 200)}`);
    err.status = 502;
    throw err;
  }

  if (!res.ok) {
    const msg =
      data?.error?.message ||
      (typeof data?.error === "string" ? data.error : null) ||
      data?.message ||
      text.slice(0, 300) ||
      res.statusText;
    const err = new Error(`Read19 ${res.status}: ${msg}`);
    err.status = res.status === 401 || res.status === 402 || res.status === 429 ? res.status : 502;
    throw err;
  }
  return data;
}

function moveInfosOf(payload) {
  const root = Array.isArray(payload?.results) ? payload.results[0] : payload;
  return root?.moveInfos ?? root?.move_infos ?? [];
}

async function runKataGo({ size, moves, maxVisits, includeOwnership, soft }) {
  if (!API_KEY) {
    const err = new Error("READ19_API_KEY missing in .env");
    err.status = 503;
    throw err;
  }
  const n = Number(size) || 9;
  // Read19는 maxVisits=1이면 moveInfos가 비어 옴 → 무조건 pass 폴백이 됨. 최소 2.
  const softN = Number(soft) || 0;
  const wantMove = softN > 0 || !includeOwnership;
  const visits = Math.max(wantMove ? 2 : 1, Math.min(1000, Number(maxVisits) || 50));
  const kataMoves = toKataMoves(moves);
  const baseQuery = {
    id: `hansu-${Date.now()}`,
    moves: kataMoves,
    boardXSize: n,
    boardYSize: n,
    rules: "chinese",
    komi: komiForSize(n),
    maxVisits: visits,
    includeOwnership: Boolean(includeOwnership),
  };

  let data = await callRead19(baseQuery);
  // 착점용인데 후보가 없으면 visits를 올려 한 번 더
  if (wantMove && moveInfosOf(data).length === 0) {
    data = await callRead19({ ...baseQuery, id: `${baseQuery.id}-retry`, maxVisits: Math.max(visits, 10) });
  }

  const picked = pickAnalysis(data, softN);
  // soft 착점에서 후보가 여전히 없으면 pass 대신 에러 (클라가 재시도/무르기)
  if (wantMove && softN > 0 && (!picked.move || picked.move.toLowerCase() === "pass")) {
    const infos = moveInfosOf(data);
    const stone = infos.find((m) => typeof m?.move === "string" && m.move.toLowerCase() !== "pass");
    if (stone?.move) picked.move = stone.move;
  }
  return picked;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    send(res, 204, {});
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/katago/health") {
    send(res, 200, { ok: true, hasKey: Boolean(API_KEY), port: PORT });
    return;
  }

  if (req.method === "POST" && (url.pathname === "/api/katago/move" || url.pathname === "/api/katago/analyze")) {
    try {
      const body = await readBody(req);
      const wantOwn = url.pathname === "/api/katago/analyze" ? body.includeOwnership !== false : false;
      // analyze(계가)는 최강 판정, move만 soft 적용
      const soft = url.pathname === "/api/katago/move" ? Number(body.soft) || 0 : 0;
      const result = await runKataGo({
        size: body.size,
        moves: body.moves,
        maxVisits: body.maxVisits,
        includeOwnership: wantOwn,
        soft,
      });
      send(res, 200, result);
    } catch (e) {
      const status = e.status && Number.isFinite(e.status) ? e.status : 500;
      send(res, status, { error: e.message || "proxy error" });
    }
    return;
  }

  send(res, 404, { error: "not found" });
});

server.listen(PORT, () => {
  console.log(`[katago-proxy] http://localhost:${PORT}`);
  console.log(`[katago-proxy] key: ${API_KEY ? "loaded" : "MISSING — set READ19_API_KEY in .env"}`);
});
