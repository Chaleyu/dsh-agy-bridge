import type { AcpAvailableModel } from './types.js';
interface SelectValue {
    value: string;
    name: string;
    description?: string | null;
}
export interface AcpSessionState {
    models?: {
        currentModelId?: string;
        availableModels?: AcpAvailableModel[];
    };
    configOptions?: {
        id: string;
        type: string;
        category?: string | null;
        currentValue?: string;
        options?: (SelectValue | {
            options: SelectValue[];
        })[];
    }[];
}
export declare function readSessionModels(state: AcpSessionState, agentId: string): {
    configId: string | undefined;
    currentModelId: string | undefined;
    availableModels: AcpAvailableModel[];
};
export {};
