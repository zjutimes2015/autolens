import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";
import { moderate } from "@/lib/moderation";

// 发表评论
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    const { id } = await params;
    const videoId = Number(id);
    const { content } = await req.json();
    if (!content || content.trim().length === 0) {
      return NextResponse.json({ error: "Comment is empty" }, { status: 400 });
    }
    if (content.length > 500) {
      return NextResponse.json({ error: "Comment too long (max 500)" }, { status: 400 });
    }

    // 内容审核（美国 UGC 合规）
    const mod = await moderate(content, process.env.OPENROUTER_API_KEY);
    if (mod.blocked) {
      return NextResponse.json({ error: "Content not allowed" }, { status: 400 });
    }

    const video = await sql`SELECT id FROM videos WHERE id = ${videoId}`;
    if (video.length === 0) return NextResponse.json({ error: "Video not found" }, { status: 404 });

    const rows = await sql`
      INSERT INTO comments (video_id, user_id, content)
      VALUES (${videoId}, ${session.userId}, ${content.trim()})
      RETURNING id, content, created_at
    `;
    const cnt = await sql`SELECT count(*)::int AS c FROM comments WHERE video_id = ${videoId}`;
    const v = await sql`SELECT seed_comments FROM videos WHERE id = ${videoId}`;
    const total = (v[0]?.seed_comments ?? 0) + cnt[0].c;
    await sql`UPDATE videos SET comments = ${total} WHERE id = ${videoId}`;

    const author = await sql`SELECT username FROM users WHERE id = ${session.userId}`;
    return NextResponse.json({
      comment: {
        id: rows[0].id,
        content: rows[0].content,
        username: author[0].username,
        createdAt: rows[0].created_at,
      },
      count: cnt[0].c,
    });
  } catch (e) {
    console.error("[comment]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
