"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Video } from "@/lib/types";
import VideoPlayer from "./VideoPlayer";

interface CurrentUser {
  id: number;
  username: string;
}

// TikTok式竖屏滑动 Feed
export default function Feed() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // 加载视频 + 当前用户
  useEffect(() => {
    fetch("/api/videos")
      .then((r) => r.json())
      .then((data) => setVideos(data))
      .catch((e) => console.error("feed load failed", e));
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .catch(() => {});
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

  // 点赞/取消赞（未登录跳登录页）
  const likeVideo = useCallback(
    async (videoId: string) => {
      if (!user) {
        router.push("/login");
        return;
      }
      try {
        const res = await fetch(`/api/videos/${videoId}/like`, { method: "POST" });
        if (res.ok) {
          const d = await res.json();
          setVideos((vs) =>
            vs.map((v) =>
              v.id === videoId ? { ...v, likes: d.count, liked: d.liked } : v
            )
          );
        }
      } catch (e) {
        console.error("like failed", e);
      }
    },
    [user, router]
  );

  // 登出
  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  // 行为埋点转发（推荐引擎数据源）
  const reportInteraction = useCallback(
    async (videoId: string, type: "watch" | "skip") => {
      if (!user) return;
      try {
        await fetch(`/api/videos/${videoId}/interaction`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type }),
        });
      } catch (e) {
        console.error("interaction failed", e);
      }
    },
    [user]
  );

  return (
    <div className="relative h-full">
      {/* 顶部栏 */}
      <div className="pointer-events-none absolute top-0 z-10 flex w-full items-center justify-between px-4 py-3">
        <span className="text-lg font-black tracking-wide text-white">
          Auto<span className="text-blue-400">Lens</span>
        </span>
        {user ? (
          <button
            onClick={logout}
            className="pointer-events-auto rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur"
          >
            {user.username} · Logout
          </button>
        ) : (
          <Link
            href="/login"
            className="pointer-events-auto rounded-full bg-blue-500 px-3 py-1 text-xs font-semibold text-white"
          >
            Sign in
          </Link>
        )}
      </div>

      {/* 滑动 Feed */}
      <div
        ref={containerRef}
        className="feed-scroll h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory"
      >
        {videos.map((v, i) => (
          <div key={v.id} data-feed-item={i}>
            <VideoPlayer
              video={v}
              isActive={i === activeIndex}
              liked={v.liked}
              onLike={likeVideo}
              onInteraction={reportInteraction}
            />
          </div>
        ))}

        {videos.length === 0 && (
          <div className="grid h-[100dvh] place-items-center text-white">
            <p className="animate-pulse text-sm text-white/60">Loading feed…</p>
          </div>
        )}
      </div>
    </div>
  );
}
