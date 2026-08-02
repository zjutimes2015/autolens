// 内容审核服务（美国 UGC 合规硬门槛）
// 双层审核：规则层（本地黑名单，零成本）+ LLM 层（OpenRouter，DeepSeek 便宜档）
// 规则层永远兜底：LLM 不可用时规则层仍生效

const BLOCK_PATTERNS: { pattern: RegExp; reason: string }[] = [
  // 暴力/武器
  { pattern: /\b(kill|murder|bomb|weapon|shoot|stabbing)\b/i, reason: "violence" },
  // 色情/露骨
  { pattern: /\b(nude|naked|porn|sex(ual)?|erotic|nsfw)\b/i, reason: "sexual" },
  // 毒品/违禁
  { pattern: /\b(drugs?|cocaine|heroin|meth|marijuana sale)\b/i, reason: "drugs" },
  // 仇恨/歧视
  { pattern: /\b(nigger|faggot|tranny)\b/i, reason: "hate" },
  // 诈骗/虚假承诺
  { pattern: /\b(guaranteed cure|miracle cure|make money fast|free money)\b/i, reason: "scam" },
  // 赌博/博彩引流（汽配社区不相关且高风险）
  { pattern: /\b(casino|betting odds|poker chips)\b/i, reason: "gambling" },
];

// 规则层：纯本地正则，零成本零延迟
export function ruleCheck(text: string): { blocked: boolean; reason?: string } {
  for (const { pattern, reason } of BLOCK_PATTERNS) {
    if (pattern.test(text)) return { blocked: true, reason };
  }
  return { blocked: false };
}

// LLM 层：OpenRouter（DeepSeek 便宜档）。未配置 key 时自动跳过（规则层兜底）
export async function llmCheck(
  text: string,
  apiKey?: string
): Promise<{ blocked: boolean; reason?: string; available: boolean }> {
  if (!apiKey) return { blocked: false, available: false };

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek/deepseek-chat",
        messages: [
          {
            role: "system",
            content:
              "You are a content moderator for an automotive video community (car repairs, DIY, parts). " +
              "Judge if the text is appropriate. Block only: violence, sexual content, hate speech, " +
              "drugs, scams, gambling, spam, or off-topic advertising. " +
              'Reply with JSON: {"blocked": true/false, "reason": "category or empty"}',
          },
          { role: "user", content: text.slice(0, 2000) },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) return { blocked: false, available: false };
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(content);
    return {
      blocked: parsed.blocked === true,
      reason: parsed.reason || undefined,
      available: true,
    };
  } catch {
    return { blocked: false, available: false };
  }
}

// 统一入口：规则层 + LLM 层
export async function moderate(
  text: string,
  apiKey?: string
): Promise<{ blocked: boolean; reason?: string; method: "rule" | "llm" | "none" }> {
  const rule = ruleCheck(text);
  if (rule.blocked) return { ...rule, method: "rule" };

  const llm = await llmCheck(text, apiKey);
  if (llm.blocked) return { blocked: true, reason: llm.reason, method: "llm" };
  if (llm.available) return { blocked: false, method: "llm" };
  return { blocked: false, method: "none" };
}
