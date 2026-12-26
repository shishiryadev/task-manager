export type Draft = { title: string; points: number; vague?: string; question?: string; criteria: string[] };
export const VAGUE = /\b(fast|faster|easy|easier|better|nice|simple|soon|improve|intuitive|seamless|etc)\b/i;

// used when the model is unavailable: one story per point, with a vague-wording check
export function localDraft(src: string): Draft {
  const vague = src.match(VAGUE)?.[0];
  return { title: src.split(/[.?!]/)[0].slice(0, 70), vague, points: vague ? 0 : src.length > 90 ? 5 : 3, criteria: [] };
}
