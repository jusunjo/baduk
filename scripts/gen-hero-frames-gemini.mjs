/**
 * Gemini 이미지로 히어로 보드 프레임 생성 (BOARD 슬롯 비움 = 코드 판 합성용)
 * 구조 레퍼런스 + 코치 얼굴 레퍼런스
 *
 *   node scripts/gen-hero-frames-gemini.mjs
 *   node scripts/gen-hero-frames-gemini.mjs --only aki
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const COACHES = [
  {
    id: "haru",
    line: "울타리 안 빈칸이 집이에요.",
    look: "young male, messy spiky black hair, bright blue eyes, navy gakuran school uniform with gold buttons",
  },
  {
    id: "sai",
    line: "서두르지 말아요. 빈칸이 집이에요.",
    look: "male, long silver-white hair, sharp violet eyes, dark high-collar coat with thin gold trim",
  },
  {
    id: "aki",
    line: "돌로 울타리 치고, 안을 가져가요.",
    look: "young female, short dark-brown bob with bangs, brown eyes, navy hoodie with white drawstrings",
  },
  {
    id: "mori",
    line: "천천히요. 울타리 안의 땅이 집입니다.",
    look: "elderly kind male, messy grey/silver hair, round glasses, beige cardigan over white shirt",
  },
  {
    id: "toya",
    line: "집 세어 봐요! 더 많으면 이겨요!",
    look: "energetic young male, bright orange spiky hair, brown eyes, dark athletic jacket with red piping",
  },
  {
    id: "yuna",
    line: "흑도 백도 집을 지어요. 마지막에 비교해요.",
    look: "young female, long straight black hair, warm brown eyes, simple light-green t-shirt",
  },
];

function loadKey() {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  if (process.env.VITE_GEMINI_API_KEY?.trim()) return process.env.VITE_GEMINI_API_KEY.trim();
  const raw = readFileSync(resolve(root, ".env"), "utf8");
  for (const line of raw.split("\n")) {
    const m = line.match(/^\s*(?:VITE_)?GEMINI_API_KEY\s*=\s*(.*)\s*$/);
    if (m) {
      let v = m[1].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (v) return v;
    }
  }
  throw new Error("GEMINI_API_KEY 필요");
}

function b64(path) {
  return readFileSync(path).toString("base64");
}

function mimeOf(path) {
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

async function callGemini({ key, parts }) {
  const model = "gemini-2.5-flash-image";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio: "9:16" },
      },
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 800)}`);
  return JSON.parse(text);
}

function extractImage(json) {
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    const d = p.inlineData ?? p.inline_data;
    if (d?.data) {
      return {
        data: d.data,
        mime: d.mimeType ?? d.mime_type ?? "image/png",
      };
    }
  }
  return null;
}

async function genOne({ key, layoutPath, facePath, coachId, line, look, outPath }) {
  const prompt = `You receive TWO reference images:
1) FACE — the ONLY character identity to use (${look})
2) LAYOUT — composition / UI chrome only. IGNORE and DELETE the character that appears in the layout image.

Create a 9:16 mobile app screen that copies LAYOUT structure EXACTLY, but with the FACE character:

STRUCTURE (lock from layout):
- Top: "Hansu" + lesson label + thin green progress bar
- Center: large EMPTY wooden Go board (NO stones). Label "BOARD" / empty slot OK. We composite real stones in code.
- Bottom-right: coach bust matching FACE identity 100% (hair, eyes, clothes). Must NOT be the layout's original character.
- Speech bubble left of coach with EXACT Korean: 「${line}」
- Bottom: big green Duo button 「다음」
- Colors: bg #131F24, accent #58CC02, panels #1A2C33

Critical: character swap is mandatory. Keep Korean crisp. Return an IMAGE. No watermark besides SynthID.`;

  const parts = [
    { text: prompt },
    { text: "FACE reference (use this identity):" },
    { inline_data: { mime_type: mimeOf(facePath), data: b64(facePath) } },
    { text: "LAYOUT reference (structure only — discard its character):" },
    { inline_data: { mime_type: mimeOf(layoutPath), data: b64(layoutPath) } },
  ];

  let lastJson = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const json = await callGemini({ key, parts });
    lastJson = json;
    const img = extractImage(json);
    if (img) {
      const ext = img.mime.includes("jpeg") || img.mime.includes("jpg") ? "jpg" : "png";
      const finalPath = outPath.replace(/\.\w+$/, `.${ext}`);
      writeFileSync(finalPath, Buffer.from(img.data, "base64"));
      console.log(
        "✓",
        coachId,
        finalPath,
        `${Math.round(Buffer.from(img.data, "base64").length / 1024)}KB`,
        attempt > 1 ? `(retry ${attempt})` : "",
      );
      return finalPath;
    }
    console.warn(`… ${coachId} attempt ${attempt}: no image, retrying`);
  }

  writeFileSync(outPath.replace(/\.\w+$/, ".response.json"), JSON.stringify(lastJson, null, 2));
  throw new Error(`${coachId}: 이미지 없음`);
}

async function main() {
  const only = process.argv.includes("--only")
    ? process.argv[process.argv.indexOf("--only") + 1]
    : null;

  const key = loadKey();
  const layoutPath = resolve(root, "public/videos/ref-hero-layout.png");
  if (!existsSync(layoutPath)) throw new Error("구조 레퍼 없음: public/videos/ref-hero-layout.png");

  const outDir = resolve(root, "public/coaches/frames");
  mkdirSync(outDir, { recursive: true });

  const list = only ? COACHES.filter((c) => c.id === only) : COACHES;
  if (!list.length) throw new Error(`unknown coach: ${only}`);

  for (const c of list) {
    const facePath = resolve(root, `public/coaches/coach-face-${c.id}.png`);
    if (!existsSync(facePath)) throw new Error(`얼굴 없음: ${facePath}`);
    const outPath = resolve(outDir, `hero-${c.id}.png`);
    try {
      await genOne({
        key,
        layoutPath,
        facePath,
        coachId: c.id,
        line: c.line,
        look: c.look,
        outPath,
      });
    } catch (e) {
      console.error("✗", c.id, e.message || e);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
