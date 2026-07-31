import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

// 点赞/取消赞（toggle）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    const { id } = await params;
    const videoId = Number(id);
    const video = await sql`SELECT id FROM videos WHERE id = ${videoId}`;
    if (video.length === 0) return NextResponse.json({ error: "Video not found" }, { status: 404 });

    const existing = await sql`
      SELECT 1 FROM likes WHERE user_id = ${session.userId} AND video_id = ${videoId}
    `;
    if (existing.length > 0) {
      await sql`DELETE FROM likes WHERE user_id = ${session.userId} AND video_id = ${videoId}`;
    } else {
      await sql`INSERT INTO likes (user_id, video_id) VALUES (${session.userId}, ${videoId})`;
    }

    const cnt = await sql`SELECT count(*)::int AS c FROM likes WHERE video_id = ${videoId}`;
    const v = await sql`SELECT seed_likes FROM videos WHERE id = ${videoId}`;
    const total = (v[0]?.seed_likes ?? 0) + cnt[0].c;
    await sql`UPDATE videos SET likes = ${total} WHERE id = ${videoId}`;

    return NextResponse.json({ liked: existing.length === 0, count: total });
  } catch (e) {
    console.error("[like]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
