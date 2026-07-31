import { NextResponse } from "next/server";
import { mockVideos, computeScore } from "@/lib/mockVideos";

// Phase 0：返回 mock 数据（按热度分排序，模拟推荐流）
// Phase 1：换成 Neon 数据库查询 + 关注流/热度流
export async function GET() {
  const sorted = [...mockVideos].sort((a, b) => computeScore(b) - computeScore(a));
  return NextResponse.json(sorted);
}
