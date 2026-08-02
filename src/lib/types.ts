export interface Video {
  id: string;
  title: string;
  description: string;
  creator: string;
  creatorHandle: string;
  avatarUrl?: string;
  videoUrl: string;
  posterUrl?: string;
  likes: number;
  comments: number;
  shares: number;
  // 车型标签（后期汽配电商的骨架）
  make?: string;
  model?: string;
  year?: number;
  partTag?: string;
  partName?: string;
  score: number; // 热度分：播放*0.4 + 赞*0.3 + 评*0.2 + 新鲜度
  liked?: boolean; // 当前用户是否已赞（未登录为 undefined）
}

export interface PartCard {
  oemNo: string;
  name: string;
  compatible: string; // "2015-2024 Toyota Camry / RAV4"
  priceUsd: number;
  available: boolean;
}
