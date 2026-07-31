"use client";

import { useEffect, useRef } from "react";
import Hls from "hls.js";
import type { Video } from "@/lib/types";

interface VideoPlayerProps {
  video: Video;
  isActive: boolean;
  liked?: boolean;
  onLike?: (videoId: string) => void;
  onInteraction?: (videoId: string, type: "watch" | "skip") => void;
}

export default function VideoPlayer({
  video,
  isActive,
  liked,
  onLike,
  onInteraction,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reportedWatch = useRef(false);

  // HLS 初始化 + 播放控制（当前可见→播放，离开→暂停）
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    let hls: Hls | null = null;
    let canPlay = false;
    const src = video.videoUrl;
    const isHls = src.includes(".m3u8");

    const tryPlay = () => {
      if (isActive && canPlay) {
        el.preload = "auto";
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    };

    // 行为埋点：滑走（skip）= 播放 <3秒就离开；重新进入重置
    if (isActive) {
      reportedWatch.current = false;
    } else if (!isActive && el.currentTime > 0 && el.currentTime < 3) {
      onInteraction?.(video.id, "skip");
    }

    if (isHls && Hls.isSupported()) {
      // 非 Safari：hls.js 走 MSE
      hls = new Hls({ startLevel: -1 }); // -1 = 自动码率
      hls.loadSource(src);
      hls.attachMedia(el);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        canPlay = true;
        tryPlay();
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          console.error("[hls] fatal error", data.type, data.details);
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls?.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls?.recoverMediaError();
        }
      });
    } else {
      // Safari 原生 HLS 或普通 MP4
      el.src = src;
      canPlay = true;
      tryPlay();
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [video.videoUrl, isActive, video.id, onInteraction]);

  // 行为埋点：完播（watch）= 播放 ≥3秒 或 ≥50% 时长（每视频只报一次）
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const onTime = () => {
      if (reportedWatch.current) return;
      const dur = el.duration || 0;
      const watchedEnough = el.currentTime >= 3 || (dur > 0 && el.currentTime >= dur * 0.5);
      if (watchedEnough) {
        reportedWatch.current = true;
        onInteraction?.(video.id, "watch");
      }
    };
    el.addEventListener("timeupdate", onTime);
    return () => el.removeEventListener("timeupdate", onTime);
  }, [video.id, onInteraction]);

  return (
    <div className="relative h-[100dvh] w-full snap-start overflow-hidden bg-black">
      <video
        ref={videoRef}
        poster={video.posterUrl}
        muted
        loop
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />

      {/* 暗化渐变：保证文字可读 */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

      {/* 右侧操作列 */}
      <div className="absolute bottom-24 right-3 flex flex-col items-center gap-5 text-white">
        <button
          className="flex flex-col items-center gap-1"
          aria-label="Like"
          onClick={() => onLike?.(video.id)}
        >
          <span
            className={`grid h-12 w-12 place-items-center rounded-full backdrop-blur transition ${
              liked ? "bg-red-500/80 text-white" : "bg-white/15 text-white"
            }`}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </span>
          <span className="text-xs font-semibold">{formatCount(video.likes)}</span>
        </button>
        <button className="flex flex-col items-center gap-1" aria-label="Comment">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </span>
          <span className="text-xs font-semibold">{formatCount(video.comments)}</span>
        </button>
        <button className="flex flex-col items-center gap-1" aria-label="Share">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 2L11 13" />
              <path d="M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </span>
          <span className="text-xs font-semibold">{formatCount(video.shares)}</span>
        </button>
      </div>

      {/* 底部信息 + 配件卡片 */}
      <div className="absolute bottom-16 left-3 right-16 text-white">
        <p className="text-base font-bold">{video.creator}</p>
        <p className="mt-1 line-clamp-2 text-sm text-white/90">{video.description}</p>
        {/* 车型标签 */}
        {video.make && (
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/20 px-3 py-1 font-medium backdrop-blur">
              {video.year} {video.make} {video.model}
            </span>
            {video.partTag && (
              <span className="rounded-full bg-blue-500/80 px-3 py-1 font-medium">
                {video.partName}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
