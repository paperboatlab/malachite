/** `to`, a new path for `from`, with a note's `.md` put back when the name typed has no ending: a dot and up to eight
 *  letters and digits of one case, a letter among them. So `v2.0` and `J.Smith` are names, and `plan.txt` says what it
 *  wants to be. */
export function keptEnding(from: string, to: string): string {
  const md = /\.md$/i.exec(from)?.[0];
  if (!md || /(^|\/)$/.test(to)) return to;
  const end = /\.([a-z\d]{1,8}|[A-Z\d]{1,8})$/.exec(to)?.[1];
  return end && /[a-z]/i.test(end) ? to : to + md;
}
