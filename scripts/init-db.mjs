// 初始化 AutoLens 数据库：建表 + 种子数据
// 用法: node scripts/init-db.mjs
import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";

function loadEnv() {
  const env = {};
  const p = path.resolve(process.cwd(), ".env.local");
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return env;
}

const env = loadEnv();
const sql = neon(env.DATABASE_URL);

async function main() {
  // 1. 建表
  console.log("[1/4] 建表...");
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      avatar_url TEXT,
      role TEXT DEFAULT 'user',
      created_at TIMESTAMPTZ DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS videos (
      id SERIAL PRIMARY KEY,
      stream_uid TEXT UNIQUE NOT NULL,
      stream_url TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      creator_id INTEGER REFERENCES users(id),
      creator_name TEXT NOT NULL,
      make TEXT,
      model TEXT,
      year INTEGER,
      part_tag TEXT,
      part_name TEXT,
      likes INTEGER DEFAULT 0,
      comments INTEGER DEFAULT 0,
      shares INTEGER DEFAULT 0,
      score INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS comments (
      id SERIAL PRIMARY KEY,
      video_id INTEGER REFERENCES videos(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id),
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER REFERENCES users(id),
      video_id INTEGER REFERENCES videos(id),
      created_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (user_id, video_id)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS follows (
      follower_id INTEGER REFERENCES users(id),
      following_id INTEGER REFERENCES users(id),
      created_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (follower_id, following_id)
    )`;
  console.log("  表创建完成 ✅");

  // 2. 种子用户（演示用：demo@autolens.app / demo1234）
  console.log("[2/4] 种子用户...");
  const hash = await bcrypt.hash("demo1234", 10);
  const user = await sql`
    INSERT INTO users (email, password_hash, username, avatar_url, role)
    VALUES ('demo@autolens.app', ${hash}, 'Michael Garage', NULL, 'creator')
    ON CONFLICT (email) DO NOTHING
    RETURNING id, username`;
  const seedUserId = user.length ? user[0].id : (await sql`SELECT id FROM users WHERE email='demo@autolens.app'`)[0].id;
  console.log(`  用户: ${user.length ? user[0].username : "已存在"} (id=${seedUserId}) ✅`);

  // 3. 种子视频（云端已转码的3个视频）
  console.log("[3/4] 种子视频...");
  const seeds = [
    {
      uid: "14c3c177b0e66d4211bf5574615fae08",
      title: "How to Replace Wiper Blades in 60 Seconds",
      desc: "DIY wiper replacement on a 2020 Toyota Camry. No tools needed. #wiper #diy #toyota",
      creator: "Michael Garage",
      make: "Toyota", model: "Camry", year: 2020,
      partTag: "wiper_blade", partName: "Front Wiper Blade Set (26\"+16\")",
      likes: 1284, comments: 86, shares: 42,
    },
    {
      uid: "f2d7d336d02fc672269ecf67f9d8d6b9",
      title: "Brake Pad Wear Check — 3 Signs You're Due",
      desc: "How to tell if your brake pads are done. #brakes #safety #mechanic",
      creator: "Parts Doctor",
      make: "Honda", model: "Civic", year: 2018,
      partTag: "brake_pad", partName: "Ceramic Brake Pad Set (Front)",
      likes: 964, comments: 51, shares: 33,
    },
    {
      uid: "47331eb5db0d527b30eae1644cd07cac",
      title: "Oil Filter Swap — The 5-Minute Job",
      desc: "Full oil filter replacement walkthrough. Save $50 doing it yourself. #oilchange #diy",
      creator: "Wrench Time",
      make: "Ford", model: "F-150", year: 2021,
      partTag: "oil_filter", partName: "Oil Filter — OEM Equivalent",
      likes: 2137, comments: 142, shares: 67,
    },
  ];
  for (const s of seeds) {
    const score = s.likes * 1 + s.comments * 3 + s.shares * 5;
    const r = await sql`
      INSERT INTO videos (stream_uid, stream_url, title, description, creator_id, creator_name, make, model, year, part_tag, part_name, likes, comments, shares, score, seed_likes, seed_comments)
      VALUES (${s.uid}, ${`https://customer-1q0u8ie173v736fj.cloudflarestream.com/${s.uid}/manifest/video.m3u8`},
              ${s.title}, ${s.desc}, ${seedUserId}, ${s.creator}, ${s.make}, ${s.model}, ${s.year},
              ${s.partTag}, ${s.partName}, ${s.likes}, ${s.comments}, ${s.shares}, ${score}, ${s.likes}, ${s.comments})
      ON CONFLICT (stream_uid) DO NOTHING
      RETURNING id, title`;
    console.log(`  ${r.length ? "插入 ✅" : "已存在 ⏭️"} ${s.title}`);
  }

  // 4. 校验
  console.log("[4/4] 校验...");
  const counts = await sql`
    SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM videos) AS videos,
           (SELECT count(*) FROM comments) AS comments, (SELECT count(*) FROM likes) AS likes`;
  console.log("  ", counts[0]);
  console.log("初始化完成 ✅");
}

main().catch((e) => {
  console.error("初始化失败:", e);
  process.exit(1);
});
