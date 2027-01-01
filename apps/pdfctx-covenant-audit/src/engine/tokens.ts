export function tokens(text: string): number {
  return text ? Math.ceil(text.length / 4) : 0
}
