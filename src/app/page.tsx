import Feed from "@/components/Feed";

// AutoLens — 海外版懂车帝 · Phase 0 视频管线验证
// 移动端：全屏竖屏滑动 Feed；桌面端：居中模拟手机竖屏
export default function Home() {
  return (
    <main className="flex h-[100dvh] w-full items-center justify-center bg-black">
      <div className="feed-frame relative h-[100dvh] w-full max-w-[420px] overflow-hidden bg-black md:h-[calc(100dvh-2rem)] md:rounded-2xl md:ring-1 md:ring-white/10">
        <Feed />
        {/* 顶部栏 */}
        <div className="pointer-events-none absolute top-0 z-10 flex w-full items-center justify-between px-4 py-3">
          <span className="text-lg font-black tracking-wide text-white">
            Auto<span className="text-blue-400">Lens</span>
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur">
            For You
          </span>
        </div>
      </div>
    </main>
  );
}
