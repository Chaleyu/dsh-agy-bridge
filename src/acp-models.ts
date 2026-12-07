import type { AcpAvailableModel } from './types.js';

interface SelectValue {
  value: string;
  name: string;
  description?: string | null;
}

export interface AcpSessionState {
  models?: { currentModelId?: string; availableModels?: AcpAvailableModel[] };
  configOptions?: {
    id: string;
    type: string;
    category?: string | null;
    currentValue?: string;
    options?: (SelectValue | { options: SelectValue[] })[];
  }[];
}

/** Some adapters expose effort variants only in the older models field. */
export function readSessionModels(state: AcpSessionState, agentId: string) {
  const legacy = state.models;
  if (legacy?.availableModels?.length) {
    return { currentModelId: legacy.currentModelId, availableModels: legacy.availableModels };
  }
  const selector = state.configOptions?.find((option) => option.type === 'select' &&
    (option.category === 'model' || option.id === 'model'));
  if (selector) {
    const values = (selector.options ?? []).flatMap((item) => 'options' in item ? item.options : [item]);
    return {
      modelConfigId: selector.id,
      currentModelId: selector.currentValue,
      availableModels: values.map((item) => ({
        modelId: item.value, name: item.name, description: item.description ?? undefined,
      })),
    };
  }
  // ACP permits agents with a fixed default and no model-selection API.
  // agy uses an empty catalog to report that login is required.
  if (agentId !== 'agy' && !legacy?.currentModelId) {
    return { currentModelId: 'default', availableModels: [{ modelId: 'default', name: 'Agent default' }] };
  }
  return { currentModelId: legacy?.currentModelId, availableModels: [] };
}
