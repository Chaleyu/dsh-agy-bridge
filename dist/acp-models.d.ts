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
/** Some adapters expose effort variants only in the older models field. */
export declare function readSessionModels(state: AcpSessionState, agentId: string): {
    currentModelId: string | undefined;
    availableModels: AcpAvailableModel[];
    modelConfigId?: undefined;
} | {
    modelConfigId: string;
    currentModelId: string | undefined;
    availableModels: {
        modelId: string;
        name: string;
        description: string | undefined;
    }[];
};
export {};
