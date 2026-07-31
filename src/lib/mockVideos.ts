import type { Video } from "./types";

// Phase 0 假数据 —— Phase 1 换成数据库 + Cloudflare Stream
export const mockVideos: Video[] = [
  {
    id: "v1",
    title: "How to Replace Wiper Blades in 60 Seconds",
    description: "DIY wiper replacement on a 2020 Toyota Camry. No tools needed. #wiper #diy #toyota",
    creator: "Michael's Garage",
    creatorHandle: "@michaelsgarage",
    videoUrl:
      "https://customer-1q0u8ie173v736fj.cloudflarestream.com/14c3c177b0e66d4211bf5574615fae08/manifest/video.m3u8",
    likes: 1284,
    comments: 86,
    shares: 42,
    make: "Toyota",
    model: "Camry",
    year: 2020,
    partTag: "wiper_blade",
    partName: "Front Wiper Blade Set (26\"+16\")",
    score: 1520,
  },
  {
    id: "v2",
    title: "Brake Pad Wear Check — 3 Signs You're Due",
    description: "How to tell if your brake pads are done. #brakes #safety #mechanic",
    creator: "Parts Doctor",
    creatorHandle: "@partsdoctor",
    videoUrl:
      "https://customer-1q0u8ie173v736fj.cloudflarestream.com/f2d7d336d02fc672269ecf67f9d8d6b9/manifest/video.m3u8",
    likes: 964,
    comments: 51,
    shares: 33,
    make: "Honda",
    model: "Civic",
    year: 2018,
    partTag: "brake_pad",
    partName: "Ceramic Brake Pad Set (Front)",
    score: 1130,
  },
  {
    id: "v3",
    title: "Oil Filter Swap — The 5-Minute Job",
    description: "Full oil filter replacement walkthrough. Save $50 doing it yourself. #oilchange #diy",
    creator: "Wrench Time",
    creatorHandle: "@wrenchtime",
    videoUrl:
      "https://customer-1q0u8ie173v736fj.cloudflarestream.com/47331eb5db0d527b30eae1644cd07cac/manifest/video.m3u8",
    likes: 2137,
    comments: 142,
    shares: 67,
    make: "Ford",
    model: "F-150",
    year: 2021,
    partTag: "oil_filter",
    partName: "Oil Filter — OEM Equivalent",
    score: 2480,
  },
];

export function computeScore(v: Video): number {
  return v.likes * 1 + v.comments * 3 + v.shares * 5;
}
