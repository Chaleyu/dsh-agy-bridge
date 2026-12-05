import type { AgentDriver } from '../driver.js';
/**
 * The official Antigravity CLI (`agy`) driver. Every method delegates to the
 * existing binary/ACP/catalog modules so the driver seam changes no behavior;
 * those modules stay the single implementation of the agy specifics.
 */
export declare const agyDriver: AgentDriver;
