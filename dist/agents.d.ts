export type AgentStatus = 'ready' | 'adapter' | 'missing';
export interface DetectedAgent {
    id: string;
    name: string;
    status: AgentStatus;
    binary: string | null;
    path: string | null;
    version: string | null;
    note: string | null;
    /** Provider route the Host half mounts for this agent, when it can speak ACP. */
    provider?: string;
}
export interface Candidate {
    id: string;
    name: string;
    /** Binary names tried in order; the first one found wins. */
    binaries: string[];
    /** Binary names that speak ACP on their own. */
    native: string[];
    /** argv that puts the native binary into ACP stdio mode (default none). */
    acpArgv?: string[];
    note: string;
}
export declare const CANDIDATES: Candidate[];
export declare function detectAgents(force?: boolean): Promise<DetectedAgent[]>;
export interface AgentsMountContext {
    inject(services: string[], callback: (scope: any) => unknown): unknown;
}
/**
 * Resolve every candidate that can speak ACP right now, without spawning it.
 * Used by the Host half to mount one provider route per detected backend, so a
 * newly installed ACP agent only needs a restart, not a code change.
 */
export interface AcpCapableAgent {
    id: string;
    name: string;
    binary: string;
    path: string;
    acpArgv: string[];
}
export declare function detectAcpCapableAgents(): AcpCapableAgent[];
/**
 * Registers the discovery route. webServer is optional: a deployment without it
 * (a CLI-only host) simply never serves the list.
 */
export declare function mountAgents(ctx: AgentsMountContext, mounted?: ReadonlyMap<string, string>): void;
