export const DELEGATION_GUIDE_START = '<!--dsh-agy-bridge:delegation-guide:start-->';
export const DELEGATION_GUIDE_END = '<!--dsh-agy-bridge:delegation-guide:end-->';

export function wrapDelegationGuide(text: string): string {
  return `${DELEGATION_GUIDE_START}\n${text}\n${DELEGATION_GUIDE_END}`;
}

export function stripDelegationGuide(text: string | undefined): string | undefined {
  if (!text) return text;
  const start = text.indexOf(DELEGATION_GUIDE_START);
  if (start < 0) return text;
  const end = text.indexOf(DELEGATION_GUIDE_END, start);
  const without = end < 0
    ? text.slice(0, start)
    : text.slice(0, start) + text.slice(end + DELEGATION_GUIDE_END.length);
  const cleaned = without.replace(/\n{3,}/g, '\n\n').trim();
  return cleaned.length > 0 ? cleaned : undefined;
}
