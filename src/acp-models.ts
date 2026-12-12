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

export function readSessionModels(state: AcpSessionState, agentId: string) {
  const legacy = state.models;
  const selects = state.configOptions?.filter((option) => option.type === 'select');
  const selector = selects?.find((option) => option.category === 'model') ??
    selects?.find((option) => !option.category && option.id === 'model');
  const available = new Map((legacy?.availableModels ?? []).map((model) => [model.modelId, model]));

  for (const item of selector?.options ?? []) {
    for (const option of 'options' in item ? item.options : [item]) {
      if (!available.has(option.value)) {
        available.set(option.value, {
          modelId: option.value, name: option.name, description: option.description ?? undefined,
        });
      }
    }
  }
  let currentModelId = legacy?.currentModelId ?? selector?.currentValue;
  const effort = selects?.find(option => option.category === 'thought_level')?.currentValue;
  if (!legacy?.currentModelId && selector?.currentValue && effort) {
    const bracketed = selector.currentValue + '[' + effort + ']';
    const suffixed = selector.currentValue + '-' + effort;
    if (available.has(bracketed)) currentModelId = bracketed;
    else if (available.has(suffixed)) currentModelId = suffixed;
  }
  if (!available.size && currentModelId) {
    available.set(currentModelId, { modelId: currentModelId, name: currentModelId });
  }
  if (!available.size && !currentModelId && !selector && !legacy && agentId !== 'agy') {
    currentModelId = 'default';
    available.set('default', { modelId: 'default', name: 'Agent default' });
  }
  return {
    configId: selector?.id,
    currentModelId,
    availableModels: [...available.values()],
  };
}
