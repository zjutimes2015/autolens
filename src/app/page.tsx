import Feed from "@/components/Feed";

// AutoLens — 海外版懂车帝 · Phase 1b 真实数据 + 用户系统
// 移动端：全屏竖屏滑动 Feed；桌面端：居中模拟手机竖屏
export default function Home() {
  return (
    <main className="flex h-[100dvh] w-full items-center justify-center bg-black">
      <div className="feed-frame relative h-[100dvh] w-full max-w-[420px] overflow-hidden bg-black md:h-[calc(100dvh-2rem)] md:rounded-2xl md:ring-1 md:ring-white/10">
        <Feed />
      </div>
    </main>
  );
}
