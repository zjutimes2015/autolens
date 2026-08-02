import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";
import { buildPersonalizedFeed } from "@/lib/recommend";

// 视频 Feed：
// - 登录用户：标签化推荐引擎（用户画像 → 打分 → 多样性）
// - 未登录：热度排序（冷启动）
export async function GET() {
  try {
    const session = await getSession();

    let likedIds = new Set<number>();
    if (session) {
      const likes = await sql`SELECT video_id FROM likes WHERE user_id = ${session.userId}`;
      likedIds = new Set(likes.map((l) => Number(l.video_id)));
    }

    let rows;
    if (session) {
      rows = await buildPersonalizedFeed(session.userId, 50);
    } else {
      rows = await sql`SELECT * FROM videos ORDER BY score DESC LIMIT 50`;
    }

    return NextResponse.json(
      rows.map((r) => ({
        id: String(r.id),
        videoUrl: r.stream_url,
        title: r.title,
        description: r.description,
        creator: r.creator_name,
        creatorHandle: `@${String(r.creator_name).toLowerCase().replace(/\s+/g, "")}`,
        make: r.make,
        model: r.model,
        year: r.year,
        partTag: r.part_tag,
        partName: r.part_name,
        likes: r.likes,
        comments: r.comments,
        shares: r.shares,
        score: r.score,
        tags: r.tags ?? [],
        liked: likedIds.has(Number(r.id)),
      }))
    );
  } catch (e) {
    console.error("[videos GET]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
