export type AgentStatus = 'ready' | 'adapter' | 'missing';
export interface DetectedAgent {
    id: string;
    name: string;
    status: AgentStatus;
    binary: string | null;
    path: string | null;
    version: string | null;
    note: string | null;
}
export declare function detectAgents(force?: boolean): Promise<DetectedAgent[]>;
export interface AgentsMountContext {
    inject(services: string[], callback: (scope: any) => unknown): unknown;
}
/**
 * Registers the discovery route. webServer is optional: a deployment without it
 * (a CLI-only host) simply never serves the list.
 */
export declare function mountAgents(ctx: AgentsMountContext): void;
