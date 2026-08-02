import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

// 行为埋点（推荐引擎数据源）：watch / like / comment / share / skip
// 说明：like/comment 已有独立业务 API，这里记录的是"行为流水"用于画像
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    const { id } = await params;
    const videoId = Number(id);
    const { type } = await req.json();

    const VALID = ["watch", "like", "comment", "share", "skip"];
    if (!VALID.includes(type)) {
      return NextResponse.json({ error: "Invalid interaction type" }, { status: 400 });
    }

    const video = await sql`SELECT id FROM videos WHERE id = ${videoId}`;
    if (video.length === 0) return NextResponse.json({ error: "Video not found" }, { status: 404 });

    await sql`
      INSERT INTO interactions (user_id, video_id, type)
      VALUES (${session.userId}, ${videoId}, ${type})
    `;

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[interaction]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
