// 修复：种子虚拟赞/评论基数与真实交互表分离
// videos.likes = seed_likes + count(likes表)  —— 点赞API不再覆盖种子基数
import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return env;
}

const sql = neon(loadEnv().DATABASE_URL);

const seeds = [
  ["14c3c177b0e66d4211bf5574615fae08", 1284, 86], // wiper
  ["f2d7d336d02fc672269ecf67f9d8d6b9", 964, 51], // brake
  ["47331eb5db0d527b30eae1644cd07cac", 2137, 142], // oil filter
];

async function main() {
  console.log("[1/4] 加列 seed_likes / seed_comments ...");
  await sql`ALTER TABLE videos ADD COLUMN IF NOT EXISTS seed_likes INTEGER DEFAULT 0`;
  await sql`ALTER TABLE videos ADD COLUMN IF NOT EXISTS seed_comments INTEGER DEFAULT 0`;

  console.log("[2/4] 写入种子基数 ...");
  for (const [uid, sl, sc] of seeds) {
    const r = await sql`UPDATE videos SET seed_likes=${sl}, seed_comments=${sc} WHERE stream_uid=${uid} RETURNING id, title`;
    console.log(`  ${r.length ? "✅" : "⚠️ 未找到"} ${uid.slice(0, 8)} (seed_likes=${sl}, seed_comments=${sc})`);
  }

  console.log("[3/4] 重算 likes/comments = 基数 + 真实交互 ...");
  await sql`
    UPDATE videos v SET
      likes = v.seed_likes + COALESCE((SELECT count(*) FROM likes l WHERE l.video_id = v.id), 0),
      comments = v.seed_comments + COALESCE((SELECT count(*) FROM comments c WHERE c.video_id = v.id), 0)
  `;

  console.log("[4/4] 校验 ...");
  const rows = await sql`SELECT id, title, likes, comments, seed_likes, seed_comments FROM videos ORDER BY id`;
  for (const r of rows) console.log(`  #${r.id} ${String(r.title).slice(0, 40)} likes=${r.likes} comments=${r.comments}`);
  console.log("修复完成 ✅");
}

main().catch((e) => {
  console.error("修复失败:", e);
  process.exit(1);
});
