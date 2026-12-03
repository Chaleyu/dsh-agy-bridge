/** Markers that let the Antigravity adapter drop its own delegation guide. */
export declare const DELEGATION_GUIDE_START = "<!--dsh-agy-bridge:delegation-guide:start-->";
export declare const DELEGATION_GUIDE_END = "<!--dsh-agy-bridge:delegation-guide:end-->";
export declare function wrapDelegationGuide(text: string): string;
/**
 * Remove the bridge delegation guide from a system prompt. The adapters strip it
 * unconditionally because the Antigravity main model must never be told to
 * delegate to itself; non-Antigravity models keep the guide untouched.
 */
export declare function stripDelegationGuide(text: string | undefined): string | undefined;
