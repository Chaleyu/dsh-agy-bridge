import type { Context } from '@deepseek-ai/cordis';
import type { AgyAcpAdapter } from '../adapter.js';
import type { AgentDriver } from '../driver.js';
import type { Semaphore } from '../concurrency.js';
import type { ResolvedBridgeConfig } from '../types.js';
export declare const SUPPORTED_ASPECT_RATIOS: readonly ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9", "1:8", "8:1", "1:4", "4:1"];
export declare function normalizeAspectRatio(value: string | undefined): string | null;
export declare function normalizeImageName(value: string | undefined, now: number): string;
export declare function buildImageAgentPrompt(spec: {
    prompt: string;
    name: string;
    aspectRatio?: string;
    imagePaths?: readonly string[];
}): string;
export declare function parseImageReply(text: string): {
    path?: string;
    error?: string;
};
export declare function extractImagePaths(text: string): string[];
export interface ImageInfo {
    mime: string;
    ext: string;
    width: number;
    height: number;
}
export declare function sniffImage(buf: Buffer): ImageInfo | null;
export declare function readImageInfo(path: string): Promise<ImageInfo | null>;
export declare function aspectMatches(width: number, height: number, requested: string | undefined): boolean;
export declare function simplifyRatio(width: number, height: number): string;
export interface ValidatedImage extends ImageInfo {
    path: string;
    bytes: number;
}
export declare function validateArtifact(path: string, maxBytes: number, requestedRatio: string | undefined): Promise<{
    ok: true;
    image: ValidatedImage;
} | {
    ok: false;
    code: string;
    error: string;
}>;
export declare function copyArtifact(source: string, outPath: string): Promise<string>;
export interface AgyImageRequest {
    prompt: string;
    name?: string;
    aspectRatio?: string;
    imagePaths?: readonly string[];
    outPath?: string;
    model?: string;
    effort?: string;
}
export interface AgyImageResult {
    ok: boolean;
    path: string;
    prompt: string;
    sourcePath?: string;
    mime: string;
    width: number;
    height: number;
    aspectRatio: string;
    bytes: number;
    name: string;
    model: string;
    effort: string;
    durationMs: number;
    conversationId?: string;
    error?: string;
    code?: string;
}
export interface AgyImageDeps {
    getConfig: () => ResolvedBridgeConfig;
    adapter: () => AgyAcpAdapter;
    driver?: AgentDriver;
    limiter: Semaphore;
    log?: (message: string) => void;
}
export declare function generateAgyImage(deps: AgyImageDeps, request: AgyImageRequest, signal?: AbortSignal): Promise<AgyImageResult>;
export declare function formatImageResult(res: AgyImageResult): string;
export declare function registerAgyImageTool(ctx: Context, deps: AgyImageDeps): (() => void) | undefined;
