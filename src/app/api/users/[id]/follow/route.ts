import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

// 关注/取消关注（toggle）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    const { id } = await params;
    const targetId = Number(id);
    if (targetId === session.userId) {
      return NextResponse.json({ error: "Cannot follow yourself" }, { status: 400 });
    }

    const target = await sql`SELECT id FROM users WHERE id = ${targetId}`;
    if (target.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const existing = await sql`
      SELECT 1 FROM follows WHERE follower_id = ${session.userId} AND following_id = ${targetId}
    `;
    if (existing.length > 0) {
      await sql`DELETE FROM follows WHERE follower_id = ${session.userId} AND following_id = ${targetId}`;
    } else {
      await sql`INSERT INTO follows (follower_id, following_id) VALUES (${session.userId}, ${targetId})`;
    }

    return NextResponse.json({ following: existing.length === 0 });
  } catch (e) {
    console.error("[follow]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
