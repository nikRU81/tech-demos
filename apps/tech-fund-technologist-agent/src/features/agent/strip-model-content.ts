export function stripModelContent(content: string): string {
  let text = content;
  const thinkingMatch = text.match(
    /^<think>[\s\S]*?<\/redacted_thinking>\s*/i,
  );
  if (thinkingMatch) {
    text = text.slice(thinkingMatch[0].length);
  }
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }
  return text.trim();
}