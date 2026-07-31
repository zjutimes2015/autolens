// AutoLens 标签体系（汽车垂直）
// 每个视频的 tags = 内容类型 + 难度 + 配件类目 + 车型关键词（自动从 make/model 生成）

export const CONTENT_TYPES = [
  "install_guide", // 安装教程
  "review", // 评测
  "diy_tips", // DIY技巧
  "diagnostics", // 故障诊断
  "showcase", // 展示
  "comparison", // 对比
] as const;

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;

export const PART_CATEGORIES = [
  "wiper",
  "brake",
  "oil_filter",
  "engine",
  "electrical",
  "interior",
  "exterior",
  "suspension",
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type PartCategory = (typeof PART_CATEGORIES)[number];

export interface TagInput {
  contentType?: ContentType;
  difficulty?: Difficulty;
  partCategory?: PartCategory;
  make?: string;
  model?: string;
  year?: number;
}

// 构建视频标签数组（小写、去重）
export function buildTags(input: TagInput): string[] {
  const tags: string[] = [];
  if (input.contentType) tags.push(input.contentType);
  if (input.difficulty) tags.push(input.difficulty);
  if (input.partCategory) tags.push(input.partCategory);
  if (input.make) tags.push(input.make.toLowerCase());
  if (input.model) tags.push(input.model.toLowerCase());
  if (input.year) tags.push(String(input.year));
  return [...new Set(tags)];
}

// 从标签数组里提取内容类型（多样性控制用）
export function findContentType(tags: string[] | null | undefined): string | undefined {
  if (!tags) return undefined;
  return tags.find((t) => (CONTENT_TYPES as readonly string[]).includes(t));
}
