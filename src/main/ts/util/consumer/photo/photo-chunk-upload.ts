import type {AxiosProgressEvent, AxiosResponse} from "axios";
import {API_PHOTO} from "../../../http/photo-service-api.ts";
import seenAxios from "../../../http/seen-axios.ts";
import type {R} from "../../../model/sys/api-result.ts";
import {StatusCode} from "../../../model/sys/api-result.ts";

/** 直接上传阈值：Spring Boot 默认 multipart 单文件上限 1MB，不超过该大小直接整文件上传，超过则走分片上传 */
export const DIRECT_UPLOAD_THRESHOLD = 1024 * 1024;
/** 默认分片大小：512KB（不超过直传阈值，保证单个分片请求能通过默认 multipart 限制） */
export const DEFAULT_CHUNK_SIZE = 512 * 1024;
/** 单个分片失败后的最大重试次数 */
const MAX_CHUNK_RETRY = 2;
/** 分片上传最大并发数 */
const MAX_CONCURRENT_CHUNKS = 3;

/**
 * 分片上传初始化结果
 */
export interface ChunkInitResult {
    /** 上传会话标识 */
    uploadId: string;
    /** 服务端确认的分片大小（字节） */
    chunkSize: number;
    /** 分片总数 */
    chunkCount: number;
    /** 已完成上传的分片序号 */
    uploadedChunkIndexes: number[];
}

/**
 * 照片上传进度回调配置
 */
export interface PhotoUploadProgressOptions {
    /** 上传进度回调，参数为 0-100 的百分比 */
    onProgress?: (percent: number) => void;
}

/**
 * 从后端响应中提取业务数据，失败时抛出带中文提示的错误
 *
 * @param res        后端响应
 * @param defaultMsg 响应无消息时的默认提示
 * @returns 业务数据
 */
function unwrapData<T>(res: AxiosResponse<R<T>>, defaultMsg: string): T {
    // 业务码非成功时抛出服务端返回的中文提示
    if (!res.data || res.data.code !== StatusCode.SUCCESS) {
        throw new Error(res.data?.msg || defaultMsg);
    }
    return res.data.data;
}

/**
 * 计算文件分片总数
 *
 * @param fileSize  文件总字节数
 * @param chunkSize 分片大小（字节）
 * @returns 分片总数
 */
export function calcChunkCount(fileSize: number, chunkSize: number): number {
    // 空文件不需要分片
    if (fileSize <= 0) {
        return 0;
    }
    // 分片大小非法时使用默认分片大小
    const size = chunkSize > 0 ? chunkSize : DEFAULT_CHUNK_SIZE;
    return Math.ceil(fileSize / size);
}

/**
 * 整文件直传（小文件）
 *
 * @param file    待上传文件
 * @param options 进度回调配置
 * @returns 照片ID
 */
function uploadDirect(file: File, options?: PhotoUploadProgressOptions): Promise<number> {
    // 构造单文件表单
    const formData = new FormData();
    formData.append("file", file);
    const api = API_PHOTO.uploadPhoto;
    return seenAxios<R<number>>({
        method: api.method,
        url: api.url,
        headers: {
            "Content-Type": "multipart/form-data",
        },
        data: formData,
        onUploadProgress(progressEvent: AxiosProgressEvent) {
            // 实时回传整文件上传进度
            if (progressEvent.total && options?.onProgress) {
                options.onProgress((progressEvent.loaded / progressEvent.total) * 100);
            }
        },
    }).then((res: AxiosResponse<R<number>>) => unwrapData<number>(res, "图片上传失败"));
}

/**
 * 初始化分片上传会话
 *
 * @param file      待上传文件
 * @param chunkSize 期望分片大小（字节）
 * @returns 上传会话信息
 */
function initChunkUpload(file: File, chunkSize: number): Promise<ChunkInitResult> {
    const api = API_PHOTO.chunkInit;
    return seenAxios<R<ChunkInitResult>>({
        method: api.method,
        url: api.url,
        data: {
            fileName: file.name,
            fileSize: file.size,
            chunkSize: chunkSize,
        },
    }).then((res: AxiosResponse<R<ChunkInitResult>>) => {
        // 业务失败时抛出中文提示
        const data = unwrapData<ChunkInitResult>(res, "初始化分片上传失败");
        // 校验后端返回的分片信息完整
        if (!data || !data.uploadId || data.chunkCount <= 0) {
            throw new Error("初始化分片上传失败");
        }
        return data;
    });
}

/**
 * 上传单个分片，失败时自动重试
 *
 * @param file       待上传文件
 * @param uploadId   上传会话标识
 * @param chunkIndex 分片序号
 * @param chunkSize  分片大小（字节）
 */
async function uploadChunkWithRetry(file: File, uploadId: string, chunkIndex: number, chunkSize: number): Promise<void> {
    // 计算当前分片在原文件中的起止位置
    const start = chunkIndex * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const api = API_PHOTO.chunkUpload;
    let lastError: unknown;
    // 最多尝试 MAX_CHUNK_RETRY + 1 次
    for (let attempt = 0; attempt <= MAX_CHUNK_RETRY; attempt++) {
        try {
            // 每次重试都重新构造表单，避免复用已被消费的 FormData
            const formData = new FormData();
            formData.append("file", file.slice(start, end), file.name);
            const res: AxiosResponse<R<boolean>> = await seenAxios<R<boolean>>({
                method: api.method,
                url: api.url,
                params: {
                    uploadId: uploadId,
                    chunkIndex: chunkIndex,
                },
                headers: {
                    "Content-Type": "multipart/form-data",
                },
                data: formData,
            });
            // 业务失败时抛出中文提示并进入重试
            unwrapData<boolean>(res, "分片上传失败");
            return;
        } catch (err) {
            // 记录最近一次错误
            lastError = err;
            // 未达到最大重试次数时，按退避时间等待后重试
            if (attempt < MAX_CHUNK_RETRY) {
                await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
            }
        }
    }
    // 重试耗尽后抛出最近一次错误
    throw lastError instanceof Error ? lastError : new Error("分片上传失败");
}

/**
 * 合并分片并返回照片ID
 *
 * @param uploadId 上传会话标识
 * @returns 照片ID
 */
function mergeChunks(uploadId: string): Promise<number> {
    const api = API_PHOTO.chunkMerge;
    return seenAxios<R<number>>({
        method: api.method,
        url: api.url,
        params: {
            uploadId: uploadId,
        },
    }).then((res: AxiosResponse<R<number>>) => unwrapData<number>(res, "合并分片失败"));
}

/**
 * 分片上传流程：初始化会话 -> 并发上传分片（失败重试） -> 合并分片
 *
 * @param file    待上传文件
 * @param options 进度回调配置
 * @returns 照片ID
 */
async function uploadByChunks(file: File, options?: PhotoUploadProgressOptions): Promise<number> {
    // 1. 初始化分片上传会话
    const initResult = await initChunkUpload(file, DEFAULT_CHUNK_SIZE);
    const uploadId = initResult.uploadId;
    const chunkCount = initResult.chunkCount;
    // 使用服务端确认的分片大小，保证切分与校验一致
    const chunkSize = initResult.chunkSize > 0 ? initResult.chunkSize : DEFAULT_CHUNK_SIZE;
    // 服务端已存在的分片（支持断点续传）不再重复上传
    const uploadedIndexes = new Set<number>(initResult.uploadedChunkIndexes ?? []);
    // 已上传字节数用于计算总进度
    let uploadedBytes = 0;
    uploadedIndexes.forEach((index) => {
        const start = index * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        uploadedBytes += Math.max(0, end - start);
    });
    // 汇报初始进度（续传时可能不为 0）
    options?.onProgress?.(Math.min(100, (uploadedBytes / file.size) * 100));
    // 2. 计算待上传分片序号，跳过已上传分片
    const pendingIndexes = Array.from({length: chunkCount}, (_, index) => index)
        .filter((index) => !uploadedIndexes.has(index));
    // 3. 简单并发池：最多同时上传 MAX_CONCURRENT_CHUNKS 个分片
    let cursor = 0;
    const workerCount = Math.min(MAX_CONCURRENT_CHUNKS, pendingIndexes.length);
    const workers = Array.from({length: workerCount}, async () => {
        while (cursor < pendingIndexes.length) {
            // 取出下一个待上传分片序号
            const currentIndex = pendingIndexes[cursor++];
            if (currentIndex === undefined) {
                break;
            }
            // 上传单个分片（内部失败重试）
            await uploadChunkWithRetry(file, uploadId, currentIndex, chunkSize);
            // 按分片实际字节数累加进度
            const start = currentIndex * chunkSize;
            const end = Math.min(start + chunkSize, file.size);
            uploadedBytes += Math.max(0, end - start);
            options?.onProgress?.(Math.min(100, (uploadedBytes / file.size) * 100));
        }
    });
    // 等待全部分片上传完成
    await Promise.all(workers);
    // 4. 合并分片得到照片ID
    const photoId = await mergeChunks(uploadId);
    // 合并完成汇报 100%
    options?.onProgress?.(100);
    return photoId;
}

/**
 * 上传照片：小文件整文件直传，大文件自动走分片上传
 *
 * @param file    待上传文件
 * @param options 进度回调配置
 * @returns 照片ID
 */
export async function uploadPhotoFile(file: File, options?: PhotoUploadProgressOptions): Promise<number> {
    // 空文件不允许上传
    if (!file || file.size <= 0) {
        throw new Error("文件为空");
    }
    // 小文件走直传，减少请求次数
    if (file.size <= DIRECT_UPLOAD_THRESHOLD) {
        return uploadDirect(file, options);
    }
    // 大文件走分片上传
    return uploadByChunks(file, options);
}
