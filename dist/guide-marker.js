/** Markers that let the Antigravity adapter drop its own delegation guide. */
export const DELEGATION_GUIDE_START = '<!--dsh-agy-bridge:delegation-guide:start-->';
export const DELEGATION_GUIDE_END = '<!--dsh-agy-bridge:delegation-guide:end-->';
export function wrapDelegationGuide(text) {
    return `${DELEGATION_GUIDE_START}\n${text}\n${DELEGATION_GUIDE_END}`;
}
/**
 * Remove the bridge delegation guide from a system prompt. The adapters strip it
 * unconditionally because the Antigravity main model must never be told to
 * delegate to itself; non-Antigravity models keep the guide untouched.
 */
export function stripDelegationGuide(text) {
    if (!text)
        return text;
    const start = text.indexOf(DELEGATION_GUIDE_START);
    if (start < 0)
        return text;
    const end = text.indexOf(DELEGATION_GUIDE_END, start);
    const without = end < 0
        ? text.slice(0, start)
        : text.slice(0, start) + text.slice(end + DELEGATION_GUIDE_END.length);
    const cleaned = without.replace(/\n{3,}/g, '\n\n').trim();
    return cleaned.length > 0 ? cleaned : undefined;
}
//# sourceMappingURL=guide-marker.js.map