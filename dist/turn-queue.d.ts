import type { AcpPromptResponse, PendingMcpToolCall } from './types.js';
export type TurnQueueEvent = {
    kind: 'thought';
    text: string;
} | {
    kind: 'text';
    text: string;
} | {
    kind: 'tool-batch';
    calls: PendingMcpToolCall[];
} | {
    kind: 'prompt-done';
    response: AcpPromptResponse;
} | {
    kind: 'error';
    error: Error;
} | {
    kind: 'aborted';
    reason: Error;
};
export declare class AsyncEventQueue<T> {
    #private;
    push(item: T): void;
    close(): void;
    next(): Promise<IteratorResult<T>>;
}
