import { neon } from "@neondatabase/serverless";

// Neon Postgres 连接（serverless 模式，每个请求按需连接）
export const sql = neon(process.env.DATABASE_URL!);
