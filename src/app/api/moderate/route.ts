import { NextResponse } from "next/server";
import { moderate } from "@/lib/moderation";
import { getSession } from "@/lib/auth";

// 文本审核 API（视频标题/描述/评论上线前调用）
// POST { text: "..." } → { blocked, reason, method }
export async function POST(req: Request) {
  try {
    // 仅登录用户可用（评论/上传都是登录后行为）
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    const { text } = await req.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }
    if (text.length > 2000) {
      return NextResponse.json({ error: "Text too long" }, { status: 400 });
    }

    const result = await moderate(text, process.env.OPENROUTER_API_KEY);
    return NextResponse.json(result);
  } catch (e) {
    console.error("[moderate]", e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
