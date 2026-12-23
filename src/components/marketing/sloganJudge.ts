export const BROKEN_SLOGAN = `function slogan(words) {
  let text = "";
  let last = words.length - 1;
  for (let i = 0; i < last; i++) {
    text += words[i] + " ";
  }
  return text;
}`;

export type SloganRun = { out?: string; other?: string; err?: string };

export const splitWords = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** The second set of words catches a hard-coded answer. */
export function judgeSlogan({ out = '', other = '', err }: SloganRun): { won: boolean; say: string } {
  if (err) return { won: false, say: err };
  if (splitWords(out).join(' ') !== 'Code by hand') return { won: false, say: `slogan() returned "${out.slice(0, 60)}"` };
  if (splitWords(other).join(' ') !== 'keep it in your head') {
    return { won: false, say: 'Right headline, but it fails with other words. No hard-coding.' };
  }
  return { won: true, say: 'Checked with a second set of words too. It holds.' };
}
