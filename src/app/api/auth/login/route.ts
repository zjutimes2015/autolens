import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { signToken, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, email, username, password_hash, role
      FROM users WHERE email = ${email}
    `;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    const u = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const token = await signToken(u.id, u.role);
    await setSessionCookie(token);

    return NextResponse.json({ id: u.id, username: u.username, email: u.email, role: u.role });
  } catch (e) {
    console.error("[login]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
