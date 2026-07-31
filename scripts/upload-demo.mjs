// 上传本地视频到 Cloudflare Stream（token 从 .env.local 读取，不进命令行）
// 用法: node scripts/upload-demo.mjs [file] [name]
import fs from "fs";
import path from "path";

function loadEnv() {
  const env = {};
  const p = path.resolve(process.cwd(), ".env.local");
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_STREAM_TOKEN) {
    console.error("MISSING_ENV: 请确认 .env.local 里有 CLOUDFLARE_ACCOUNT_ID 和 CLOUDFLARE_STREAM_TOKEN");
    process.exit(1);
  }
  return env;
}

const env = loadEnv();
const ACCOUNT = env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = env.CLOUDFLARE_STREAM_TOKEN;
const API = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/stream`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const file = process.argv[2] || "public/videos/demo1.mp4";
  const name = process.argv[3] || path.basename(file);

  // 1. 上传
  const buf = fs.readFileSync(file);
  const form = new FormData();
  form.append("file", new Blob([buf]), file);
  form.append("meta", JSON.stringify({ name }));
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: form,
  });
  const d = await res.json();
  if (!d.success) {
    console.error("UPLOAD_FAILED:", JSON.stringify(d.errors));
    process.exit(1);
  }
  const uid = d.result.uid;
  console.log("UPLOAD_OK uid=" + uid + " status=" + d.result.status.state);

  // 2. 轮询转码状态直到 ready
  for (let i = 0; i < 40; i++) {
    await sleep(3000);
    const st = await fetch(`${API}/${uid}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    const sd = await st.json();
    const state = sd.result?.status?.state;
    if (i % 3 === 0 || state === "ready" || state === "error") {
      console.log(`poll[${i}] state=${state}`);
    }
    if (state === "ready") {
      console.log("READY_UID=" + uid);
      console.log("READY_HLS=" + sd.result?.playback?.hls);
      process.exit(0);
    }
    if (state === "error") {
      console.error("TRANSCODE_ERROR:", JSON.stringify(sd.result?.status));
      process.exit(1);
    }
  }
  console.error("TIMEOUT: 转码超过2分钟未完成，请到后台检查");
  process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
