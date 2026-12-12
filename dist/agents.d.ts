export interface AcpCapableAgent {
    id: string;
    name: string;
    binary: string;
    path: string;
    acpArgv: string[];
}
export declare function detectAcpCapableAgents(): AcpCapableAgent[];
interface AgentsMountContext {
    inject(services: string[], callback: (scope: any) => unknown): unknown;
}
export declare function mountAgents(ctx: AgentsMountContext, mounted: ReadonlyMap<string, string>): void;
export {};
