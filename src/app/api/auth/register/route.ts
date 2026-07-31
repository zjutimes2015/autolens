import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { signToken, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { email, username, password } = await req.json();

    // 校验
    if (!email || !username || !password) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }
    if (username.length < 2 || username.length > 30) {
      return NextResponse.json({ error: "Username must be 2-30 characters" }, { status: 400 });
    }

    const exists = await sql`SELECT id FROM users WHERE email = ${email} OR username = ${username}`;
    if (exists.length > 0) {
      return NextResponse.json({ error: "Email or username already taken" }, { status: 409 });
    }

    const hash = await bcrypt.hash(password, 10);
    const rows = await sql`
      INSERT INTO users (email, password_hash, username)
      VALUES (${email}, ${hash}, ${username})
      RETURNING id, username, role, created_at
    `;
    const u = rows[0];

    const token = await signToken(u.id, u.role);
    await setSessionCookie(token);

    return NextResponse.json({ id: u.id, username: u.username, email, role: u.role });
  } catch (e) {
    console.error("[register]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
