import type { AcpCapableAgent } from '../agents.js';
import type { AgentDriver } from '../driver.js';
/**
 * A driver for any local ACP-speaking agent that is not agy.
 *
 * The only vendor-specific bits are the argv that starts the ACP stdio server
 * and the binary that owns its credentials; catalog grouping and capability
 * mapping are shared with every other driver.
 */
export interface GenericAcpSpec {
    /** Discovery id, also the provider id prefix (`<id>-acp`). */
    id: string;
    displayName: string;
    /** Absolute path resolved during discovery. */
    binaryPath: string;
    /** argv that puts the binary into ACP stdio mode. */
    argv: readonly string[];
    /** Directory that holds the agent's credentials, used by doctor. */
    stateDir?: string;
    pluginVersion: string;
}
export declare function createGenericAcpDriver(spec: GenericAcpSpec): AgentDriver;
export declare function driverForAgent(agent: AcpCapableAgent, pluginVersion: string): AgentDriver;
