/**
 * Gemini Omni — 집(영토) 개념 설명 mp4
 * node scripts/gen-coach-territory-mp4.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function loadKey() {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  if (process.env.VITE_GEMINI_API_KEY?.trim()) return process.env.VITE_GEMINI_API_KEY.trim();
  const envPath = resolve(root, ".env");
  if (!existsSync(envPath)) throw new Error(".env 없음");
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const m = line.match(/^\s*(?:VITE_)?GEMINI_API_KEY\s*=\s*(.*)\s*$/);
    if (m) {
      let v = m[1].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (v) return v;
    }
  }
  throw new Error("GEMINI_API_KEY / VITE_GEMINI_API_KEY 필요");
}

function b64File(path) {
  return readFileSync(path).toString("base64");
}

const PROMPT = `Create a CLEAN, MINIMAL educational explainer video about the game of Go (Baduk).

VISUAL STYLE (important):
- Concise modern design: soft off-white / pale cream background, generous empty space
- Flat illustration / soft anime UI — NOT busy, NOT photorealistic, NOT cyberpunk
- Large readable Go board as the hero; coach is small, calm, lower-corner inset
- Soft mint for Black territory, soft sky-blue for White territory
- Korean captions only, short lines, big type, no English, no watermark, no logos, no emojis

CHARACTER:
- First image = coach face reference (young anime boy, messy black hair). Keep likeness consistent but keep him SMALL on screen.

BOARD:
- Second image = accurate Go board reference with black stones enclosing top-left empty points (mint tint) and white stones enclosing bottom-right empty points (blue tint). Use this board layout faithfully — correct grid intersections, stones ON intersections, enclosed EMPTY points = territory (집).

TEACHING STORY (richer than "just build more"):
0-3s: Wide clean shot of the board. Korean VO (clear, calm): "바둑판의 빈 교차점이 땅이에요." Soft highlight pulses on empty intersections.
3-6s: Black stones form a connected wall around the top-left. VO: "돌은 울타리예요. 이어 붙이면 안쪽을 지킬 수 있어요." Mint fill gently appears inside the black enclosure. Tiny caption: 울타리 → 집
6-9s: Same idea for White on bottom-right with blue fill. VO: "백도 똑같이 자기 울타리 안을 집으로 가져가요." Caption: 흑 집 / 백 집
9-12s: Simple count UI: empty points inside black = 11, white = 9. VO: "마지막에 집(빈칸)을 세어요. 더 많은 쪽이 이겨요." Caption: 흑 11 · 백 9 → 흑 승리. Coach gives a small nod. End on quiet board + one line: "집 = 울타리 안의 빈칸"

Motion: slow, educational, smooth pans, no flashy transitions, no cluttered effects.
Duration feel: ~12 seconds, portrait 9:16 for mobile.`;

async function main() {
  const key = loadKey();
  const facePath = resolve(root, "public/coaches/coach-face-haru.png");
  const boardPath = resolve(root, "public/videos/ref-board-territory-clean.jpg");
  if (!existsSync(facePath)) throw new Error(`얼굴 없음: ${facePath}`);
  if (!existsSync(boardPath)) throw new Error(`보드 레퍼런스 없음: ${boardPath}`);

  const outDir = resolve(root, "public/videos");
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, "coach-territory-haru.mp4");

  console.log("Gemini Omni 재생성 중… (간결 디자인 · 집 개념 풀 설명)");

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      model: "gemini-omni-1.2-flash",
      input: [
        { type: "image", data: b64File(facePath), mime_type: "image/png" },
        { type: "image", data: b64File(boardPath), mime_type: "image/jpeg" },
        { type: "text", text: PROMPT },
      ],
      response_format: {
        type: "video",
        aspect_ratio: "9:16",
        duration: "12s",
        resolution: "720p",
      },
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    console.error("API 실패", res.status, text.slice(0, 2500));
    process.exit(1);
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    console.error("JSON 파싱 실패", text.slice(0, 500));
    process.exit(1);
  }

  let b64 = json?.output_video?.data ?? json?.result?.output_video?.data ?? null;

  if (!b64 && Array.isArray(json?.steps)) {
    for (const step of json.steps) {
      const contents = step?.content ?? step?.model_output?.content ?? [];
      const list = Array.isArray(contents) ? contents : [contents];
      for (const c of list) {
        if (c?.type === "video" && c?.data) {
          b64 = c.data;
          break;
        }
      }
      if (b64) break;
    }
  }

  if (!b64) {
    const blob = JSON.stringify(json);
    const m = blob.match(/"mime_type"\s*:\s*"video\/mp4"\s*,\s*"data"\s*:\s*"([^"]+)"/);
    if (m) b64 = m[1];
  }

  if (!b64) {
    writeFileSync(resolve(outDir, "coach-territory-haru.response.json"), JSON.stringify(json, null, 2));
    console.error("video data 없음. 응답 저장: public/videos/coach-territory-haru.response.json");
    process.exit(1);
  }

  writeFileSync(outPath, Buffer.from(b64, "base64"));
  console.log("저장:", outPath, `(${Math.round(Buffer.from(b64, "base64").length / 1024)} KB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
