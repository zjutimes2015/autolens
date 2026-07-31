// 推荐系统数据迁移：videos.tags 列 + interactions 行为流水表 + 种子标签
// 用法: node scripts/add-recommend.mjs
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

// 种子视频标签（contentType / difficulty / partCategory / make / model）
const seedTags = [
  ["14c3c177b0e66d4211bf5574615fae08", ["install_guide", "beginner", "wiper", "toyota", "camry"]],
  ["f2d7d336d02fc672269ecf67f9d8d6b9", ["diagnostics", "intermediate", "brake", "honda", "civic"]],
  ["47331eb5db0d527b30eae1644cd07cac", ["install_guide", "beginner", "oil_filter", "ford", "f-150"]],
];

async function main() {
  console.log("[1/3] 加列 videos.tags ...");
  await sql`ALTER TABLE videos ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'`;

  console.log("[2/3] 建 interactions 行为流水表 ...");
  await sql`
    CREATE TABLE IF NOT EXISTS interactions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      video_id INTEGER REFERENCES videos(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('watch', 'like', 'comment', 'share', 'skip')),
      created_at TIMESTAMPTZ DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS idx_interactions_user ON interactions (user_id, created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_interactions_video ON interactions (video_id)`;

  console.log("[3/3] 写入种子视频标签 ...");
  for (const [uid, tags] of seedTags) {
    const r = await sql`UPDATE videos SET tags = ${tags} WHERE stream_uid = ${uid} RETURNING id, title`;
    console.log(`  ${r.length ? "✅" : "⚠️ 未找到"} ${uid.slice(0, 8)} -> [${tags.join(", ")}]`);
  }

  const check = await sql`SELECT id, title, tags FROM videos ORDER BY id`;
  for (const r of check) console.log(`  #${r.id} ${String(r.title).slice(0, 36)} tags=${JSON.stringify(r.tags)}`);
  console.log("迁移完成 ✅");
}

main().catch((e) => {
  console.error("迁移失败:", e);
  process.exit(1);
});
