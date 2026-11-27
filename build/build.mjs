// 构建脚本：拼接正文 → 加密 → 注入 shell → 输出单文件 HTML
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf("--" + n);
  return i >= 0 ? args[i + 1] : d;
};
const PROOF = args.includes("--proof");

const KEY = "S3VK-9QMR-2XTF-7HPD-4LNC";
const ITERS = 600000;
const AAD = "PAI-SEC-2026-11|v1";
const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

const PARTS = ["body-1.html", "body-2.html", "body-3a.html", "body-3b.html", "body-3c.html", "body-3d.html", "body-4a.html", "body-4b.html", "body-4c.html"];
let html = PARTS.map((p) => fs.readFileSync(path.join(DIR, p), "utf8")).join("\n");
const js = fs.readFileSync(path.join(DIR, "body.js"), "utf8");

// ================= 不可见水印 =================
// 用零宽字符把署名编码进正文：肉眼不可见、复制粘贴会跟着走。
const WM_MSG = "HuanXiangShiDai|PAI-SEC-2026-11|v1.0";
const WM_START = "\u2063\u2060";
const WM_END = "\u2060\u2063";
function zwEncode(msg) {
  const bytes = Buffer.from(msg, "utf8");
  let out = WM_START;
  for (const b of bytes) for (let i = 7; i >= 0; i--) out += (b >> i) & 1 ? "\u200c" : "\u200b";
  return out + WM_END;
}
const WM = zwEncode(WM_MSG);

/** 在每个 <h1> 后、每 3 个 <h2> 后、首尾各插一段水印 */
function stampBody(src) {
  let i = 0;
  src = src.replace(/<\/h1>/g, (m) => m + WM);
  src = src.replace(/<\/h2>/g, (m) => (++i % 3 === 0 ? m + WM : m));
  if (!src.startsWith(WM_START)) src = WM + src;
  return src + WM;
}
html = stampBody(html);
console.log("watermark: inserted", html.split(WM_START).length - 1, "times into body");

// ---- 打包测试包：把 build/lab 下所有文件嵌进密文 ----
const BIN_EXT = /\.(png|jpe?g|gif|pdf|docm|docx|xlsx|exe|wav|mp3|zip|ico|bin)$/i;
function walk(dir, base) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith("_") || e.name.startsWith(".")) continue;
    const abs = path.join(dir, e.name);
    const rel = base ? base + "/" + e.name : e.name;
    if (e.isDirectory()) out = out.concat(walk(abs, rel));
    else if (e.isFile()) out.push({ abs, rel });
  }
  return out;
}
const labFiles = walk(path.join(DIR, "lab"), "").map(({ abs, rel }) => {
  const buf = fs.readFileSync(abs);
  const isBin = BIN_EXT.test(rel);
  return isBin
    ? { p: "PAI-SEC-lab/" + rel, t: "b64", d: buf.toString("base64") }
    : { p: "PAI-SEC-lab/" + rel, t: "text", d: buf.toString("utf8") };
});
console.log("lab files:", labFiles.length, "| raw bytes:", labFiles.reduce((a, f) => a + f.d.length, 0));

// 内联图片
const imgHidden = fs.readFileSync(path.join(DIR, "img_hidden.b64"), "utf8").trim();
const imgExif = fs.readFileSync(path.join(DIR, "img_exif.b64"), "utf8").trim();
html = html.replaceAll("__IMG_HIDDEN__", imgHidden).replaceAll("__IMG_EXIF__", imgExif);

// 检查是否还有未替换的占位符
const TOKENS = ["__CIPHER__", "__KEY__", "__SALT__", "__ITERS__", "__CIPHER_HASH__", "__BUILT_AT__", "__BODY_PAGES__", "__IMG_HIDDEN__", "__IMG_EXIF__"];
const left = TOKENS.filter((t) => html.includes(t));
if (left.length) console.warn("未替换占位符:", left.join(", "));

const payload = JSON.stringify({ html, js, files: labFiles });

// --- 加密 ---
const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = crypto.pbkdf2Sync(Buffer.from(norm(KEY), "utf8"), salt, ITERS, 32, "sha256");
const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
cipher.setAAD(Buffer.from(AAD, "utf8"));
const ct = Buffer.concat([cipher.update(Buffer.from(payload, "utf8")), cipher.final()]);
const tag = cipher.getAuthTag();
const blob = Buffer.concat([iv, ct, tag]);
const b64 = blob.toString("base64");
const hash16 = crypto.createHash("sha256").update(b64).digest("hex").slice(0, 16);

const shell = fs.readFileSync(path.join(DIR, "shell.html"), "utf8");
const now = new Date();
const builtAt =
  now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
const pages = flag("pages", "60");

function stampShell(src) {
  const head =
    `\n<meta name="author" content="HuanXiangShiDai (GitHub)">` +
    `\n<meta name="generator" content="PAI-SEC kit builder v1.0">` +
    `\n<meta name="dcterms.source" content="https://github.com/HuanXiangShiDai">` +
    `\n<meta name="wm" content="${WM_MSG}">` +
    `\n<style>:root{--wm:"HuanXiangShiDai"}</style>\n`;
  src = src.replace("</head>", head + "</head>");

  const open =
    `\n<!-- 本文件由 GitHub @HuanXiangShiDai 制作 · 不可见署名已写入正文，识别方法见附录 D.3 -->\n` +
    `<div aria-hidden="true" style="position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;color:transparent;pointer-events:none;user-select:text">HuanXiangShiDai · PAI-SEC-2026-11</div>\n` +
    WM + "\n";
  src = src.replace('<body class="locked">', '<body class="locked">' + open);

  src = src.replace("</body>", `\n<!-- ${WM_MSG} -->\n${WM}\n</body>`);
  return src;
}

function render(cipherText, extra) {
  return stampShell(shell)
    .replaceAll("__CIPHER__", cipherText)
    .replaceAll("__CIPHER_HASH__", hash16)
    .replaceAll("__KEY__", KEY)
    .replaceAll("__BUILT_AT__", builtAt)
    .replaceAll("__BODY_PAGES__", pages)
    .replace("__SALT__", JSON.stringify([...salt]))
    .replace("__ITERS__", String(ITERS))
    .replace("</body>", extra + "\n</body>");
}

const outDir = path.resolve(DIR, "..");
if (PROOF) {
  // 明文版，仅用于统计页数与视觉检查
  const proof = render("", `<script>window.addEventListener('load',function(){})</script>`);
  const doc = proof.replace(
    '<div id="doc" hidden>',
    '<div id="doc">'
  ).replace(
    'document.getElementById("gate").hidden = true;',
    ''
  );
  // 直接把正文塞进 content，跳过解密
  const injected = doc
    .replace('<article id="content"></article>', `<article id="content">${html}</article>`)
    .replace('<div id="gate">', '<div id="gate" hidden>');
  fs.writeFileSync(path.join(DIR, "_proof.html"), injected);
  fs.writeFileSync(path.join(DIR, "payload.plain.html"), html);
  console.log("proof written, html chars:", html.length);
} else {
  const out = render(b64, "");
  const target = path.join(outDir, "AI人格体-群聊与网络安全自测手册-v1.0.html");
  fs.writeFileSync(target, out);
  console.log("written:", target);
  console.log("payload chars:", payload.length, "| b64 chars:", b64.length, "| hash:", hash16);
}
