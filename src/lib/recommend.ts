// AutoLens 标签化推荐引擎（TikTok 算法简化版）
// 原理：用户行为 → 标签兴趣向量 → 内容匹配打分 + 热度 + 新鲜度 + 多样性控制
// 详见 docs/recommendation-system.md

import { sql } from "./db";
import { findContentType } from "./tags";

// 行为权重（模仿 TikTok 信号强度：完播 > 点赞 > 评论 > 分享；跳过为负反馈）
export const BEHAVIOR_WEIGHTS: Record<string, number> = {
  watch: 2,
  like: 3,
  comment: 4,
  share: 5,
  skip: -1,
};

export interface RecommendVideo {
  id: number;
  stream_url: string;
  title: string;
  description: string;
  creator_name: string;
  make: string | null;
  model: string | null;
  year: number | null;
  part_tag: string | null;
  part_name: string | null;
  likes: number;
  comments: number;
  shares: number;
  score: number;
  tags: string[];
  created_at: string;
}

// 1. 用户画像：最近50条交互 → 标签权重向量（归一化 -1..1）
export async function getUserProfile(userId: number): Promise<Map<string, number>> {
  const rows = await sql`
    SELECT i.type, v.tags
    FROM interactions i
    JOIN videos v ON v.id = i.video_id
    WHERE i.user_id = ${userId}
    ORDER BY i.created_at DESC
    LIMIT 50
  `;

  const profile = new Map<string, number>();
  for (const r of rows) {
    const w = BEHAVIOR_WEIGHTS[r.type as string] ?? 0;
    for (const tag of (r.tags as string[]) ?? []) {
      profile.set(tag, (profile.get(tag) ?? 0) + w);
    }
  }
  // 归一化
  let max = 0;
  for (const v of profile.values()) max = Math.max(max, Math.abs(v));
  if (max > 0) {
    for (const [k, v] of profile) profile.set(k, v / max);
  }
  return profile;
}

// 2. 个性化 Feed：召回（未交互）→ 打分 → 多样性重排
export async function buildPersonalizedFeed(
  userId: number,
  limit = 50
): Promise<RecommendVideo[]> {
  const profile = await getUserProfile(userId);
  const hasInteraction = profile.size > 0;

  // 冷启动：无交互 → 纯热度排序（当前行为）
  if (!hasInteraction) {
    const rows = await sql`
      SELECT * FROM videos ORDER BY score DESC LIMIT ${limit}
    `;
    return rows as unknown as RecommendVideo[];
  }

  // 召回：排除已交互过的视频
  const rows = (await sql`
    SELECT v.* FROM videos v
    WHERE NOT EXISTS (
      SELECT 1 FROM interactions i
      WHERE i.video_id = v.id AND i.user_id = ${userId}
    )
    ORDER BY v.score DESC
    LIMIT 200
  `) as unknown as RecommendVideo[];

  if (rows.length === 0) return rows;

  // 打分：0.6×兴趣匹配 + 0.3×热度 + 0.1×新鲜度
  const maxHeat = Math.max(...rows.map((r) => r.score), 1);
  const now = Date.now();
  const scored = rows
    .map((r) => {
      const tags: string[] = r.tags ?? [];
      const match =
        tags.length > 0
          ? tags.reduce((s, t) => s + (profile.get(t) ?? 0), 0) / tags.length
          : 0;
      const heat = r.score / maxHeat;
      const ageHours = (now - new Date(r.created_at).getTime()) / 3600000;
      const fresh = Math.max(0, 1 - ageHours / 168); // 7天线性衰减
      const recScore = 0.6 * Math.max(0, match) + 0.3 * heat + 0.1 * fresh;
      return { ...r, recScore };
    })
    .sort((a, b) => b.recScore - a.recScore);

  // 多样性重排（模仿TK：不连续推同创作者；同内容类型最多连续2个）
  const result: (RecommendVideo & { recScore: number })[] = [];
  const recentCreators: string[] = [];
  const recentTypes: string[] = [];
  const pool = [...scored];

  while (pool.length > 0 && result.length < limit) {
    let pick = 0;
    for (let i = 0; i < pool.length; i++) {
      const sameCreator = recentCreators.includes(pool[i].creator_name);
      const type = findContentType(pool[i].tags);
      const sameTypeCount = recentTypes.filter((t) => t === type).length;
      const sameType = type !== undefined && sameTypeCount >= 2;
      if (!sameCreator && !sameType) {
        pick = i;
        break;
      }
    }
    const v = pool.splice(pick, 1)[0];
    result.push(v);
    recentCreators.push(v.creator_name);
    const t = findContentType(v.tags);
    if (t) recentTypes.push(t);
    // 保持窗口短（只看最近几个）
    if (recentCreators.length > 5) recentCreators.shift();
    if (recentTypes.length > 8) recentTypes.shift();
  }

  return result;
}
