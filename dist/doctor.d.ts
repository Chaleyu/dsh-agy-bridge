import type { AgentDriver } from './driver.js';
import type { AgyDoctorReport } from './types.js';
/**
 * Perform a non-destructive end-to-end health check against the local official `agy` binary:
 * binary lookup -> state directory writability -> ACP handshake -> `session/new` tier & models.
 * Consumes zero model tokens.
 */
export declare function runAgyDoctor(opts?: {
    agyPath?: string;
    startupTimeoutMs?: number;
    driver?: AgentDriver;
}): Promise<AgyDoctorReport>;
