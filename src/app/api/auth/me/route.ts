import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const rows = await sql`
    SELECT id, email, username, avatar_url, role, created_at
    FROM users WHERE id = ${session.userId}
  `;
  if (rows.length === 0) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const u = rows[0];
  return NextResponse.json({
    user: { id: u.id, email: u.email, username: u.username, role: u.role },
  });
}
