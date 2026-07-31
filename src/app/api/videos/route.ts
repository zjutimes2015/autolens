import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

// 视频 Feed：从数据库读取，按热度分排序；登录用户附带 liked 状态
export async function GET() {
  try {
    const session = await getSession();
    let likedIds = new Set<number>();
    if (session) {
      const likes = await sql`SELECT video_id FROM likes WHERE user_id = ${session.userId}`;
      likedIds = new Set(likes.map((l) => Number(l.video_id)));
    }

    const rows = await sql`
      SELECT id, stream_uid, stream_url, title, description, creator_id, creator_name,
             make, model, year, part_tag, part_name, likes, comments, shares, score, created_at
      FROM videos
      ORDER BY score DESC
    `;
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
        liked: likedIds.has(Number(r.id)),
      }))
    );
  } catch (e) {
    console.error("[videos GET]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
