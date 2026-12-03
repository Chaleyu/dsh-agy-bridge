import type { Context } from '@deepseek-ai/cordis';
import type { ImageAttachmentRef, ImageMediaType } from '@deepseek-ai/dsh-attachment';
import type { AgyAcpAdapter } from '../adapter.js';
/** Minimal read/write face of the optional attachment service. */
export interface AttachmentsFace {
    readImage?(ref: ImageAttachmentRef, signal?: AbortSignal): Promise<{
        ref: ImageAttachmentRef;
        data: Uint8Array;
    }>;
    saveImage?(input: {
        data: Uint8Array;
        mediaType: ImageMediaType;
        name?: string;
    }): Promise<ImageAttachmentRef>;
}
/** Capture the attachment service via cordis injection (hot-swappable). */
export declare function captureAttachments(ctx: Context): () => AttachmentsFace | undefined;
/** Sniff a supported raster image from its magic bytes. */
export declare function sniffImageMediaType(data: Uint8Array): ImageMediaType | undefined;
/** Run one AGY vision turn through the shared pool. */
export declare function agyReadImage(adapter: AgyAcpAdapter, data: Uint8Array, mediaType: ImageMediaType, extra?: string, signal?: AbortSignal): Promise<string>;
export interface ReadImageToolOptions {
    adapter: () => AgyAcpAdapter;
    attachments: () => AttachmentsFace | undefined;
    toolName?: string;
}
/**
 * Register `read_image_agy`: lets any text-only main model ask AGY to inspect
 * an image and return a text transcription. The image bytes travel as an ACP
 * image part through `AgyWorkerPool`, so it shares the global concurrency limit.
 */
export declare function registerReadImageTool(ctx: Context, options: ReadImageToolOptions): (() => void) | undefined;
/**
 * Install the pasted-image relay: text-only main models get an AGY transcription
 * instead of an image block, while image-capable routes and the Antigravity
 * route itself pass images through untouched.
 */
export declare function installImageRelay(ctx: Context, adapter: () => AgyAcpAdapter, attachments: () => AttachmentsFace | undefined, agyProviderId: string): (() => void) | undefined;
