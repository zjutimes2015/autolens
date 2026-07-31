"use client";

import { useEffect, useRef, useState } from "react";
import type { Video } from "@/lib/types";
import VideoPlayer from "./VideoPlayer";

// TikTok式竖屏滑动 Feed
export default function Feed() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Phase 0：从 API 拉 mock 数据（Phase 1 换成真实数据库）
  useEffect(() => {
    fetch("/api/videos")
      .then((r) => r.json())
      .then((data) => setVideos(data))
      .catch((e) => console.error("feed load failed", e));
  }, []);

  // IntersectionObserver：哪个视频进入视口中心，谁就是 active
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const items = Array.from(container.querySelectorAll<HTMLElement>("[data-feed-item]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.feedItem);
            setActiveIndex(idx);
          }
        }
      },
      { root: container, threshold: 0.6 }
    );
    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [videos.length]);

  return (
    <div
      ref={containerRef}
      className="feed-scroll h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory"
    >
      {videos.map((v, i) => (
        <div key={v.id} data-feed-item={i}>
          <VideoPlayer video={v} isActive={i === activeIndex} />
        </div>
      ))}

      {videos.length === 0 && (
        <div className="grid h-[100dvh] place-items-center text-white">
          <p className="animate-pulse text-sm text-white/60">Loading feed…</p>
        </div>
      )}
    </div>
  );
}
