// @vitest-environment node
// 本用例只依赖 Node 内置的 File/FormData，无需 jsdom 环境
import {beforeEach, describe, expect, it, vi} from "vitest";

// 使用 vi.hoisted 声明共享 mock，保证在 vi.mock 提升后仍可引用
const {mockSeenAxios} = vi.hoisted(() => ({mockSeenAxios: vi.fn()}));

// 用 mock 替换 axios 实例，避免真实网络请求
vi.mock("../../main/ts/http/seen-axios.ts", () => ({
    default: mockSeenAxios,
}));

import {
    calcChunkCount,
    DEFAULT_CHUNK_SIZE,
    DIRECT_UPLOAD_THRESHOLD,
    uploadPhotoFile
} from "../../main/ts/util/consumer/photo/photo-chunk-upload";

/** 构造指定字节数的测试文件 */
function createFile(size: number, name = "test.jpg"): File {
    // 使用 0 填充字节数组模拟图片内容
    return new File([new Uint8Array(size)], name, {type: "image/jpeg"});
}

/** 构造业务成功的后端响应 */
function okResponse<T>(data: T) {
    // 业务码 1 表示成功
    return {data: {code: 1, msg: "成功", data: data}};
}

/** 构造业务失败的后端响应 */
function errorResponse(msg: string) {
    // 业务码 0 表示失败
    return {data: {code: 0, msg: msg, data: null}};
}

describe("photo-chunk-upload.ts", () => {
    beforeEach(() => {
        // 每个用例前清空 mock 调用记录
        mockSeenAxios.mockReset();
    });

    it("calcChunkCount 按分片大小向上取整", () => {
        // 5MB 按 2MB 分片应分成 3 片
        expect(calcChunkCount(5 * 1024 * 1024, 2 * 1024 * 1024)).toBe(3);
        // 整除时应为精确片数
        expect(calcChunkCount(4 * 1024 * 1024, 2 * 1024 * 1024)).toBe(2);
        // 空文件返回 0
        expect(calcChunkCount(0, DEFAULT_CHUNK_SIZE)).toBe(0);
        // 分片大小非法时使用默认分片大小（3MB 按 512KB 分片应分成 6 片）
        expect(calcChunkCount(3 * 1024 * 1024, 0)).toBe(6);
    });

    it("小文件走整文件直传并回传进度", async () => {
        const onProgress = vi.fn();
        // 直传接口返回照片ID 66，并触发一次上传进度回调
        mockSeenAxios.mockImplementationOnce((config) => {
            config.onUploadProgress?.({loaded: 512, total: 1024});
            return Promise.resolve(okResponse(66));
        });
        // 构造 1KB 小文件
        const photoId = await uploadPhotoFile(createFile(1024, "small.jpg"), {onProgress});
        expect(photoId).toBe(66);
        // 只应调用一次直传接口
        expect(mockSeenAxios).toHaveBeenCalledTimes(1);
        expect(mockSeenAxios.mock.calls[0][0].url).toBe("/seen/rest-v1/photo/photo/upload");
        // 进度应为 50%
        expect(onProgress).toHaveBeenCalledWith(50);
    });

    it("大文件走分片上传：初始化 -> 上传分片 -> 合并", async () => {
        // 记录上传的分片序号
        const uploadedIndexes: number[] = [];
        mockSeenAxios.mockImplementation((config) => {
            if (config.url.endsWith("/chunk/init")) {
                // 初始化返回 3 片会话
                return Promise.resolve(okResponse({
                    uploadId: "a".repeat(32),
                    chunkSize: DEFAULT_CHUNK_SIZE,
                    chunkCount: 3,
                    uploadedChunkIndexes: [],
                }));
            }
            if (config.url.endsWith("/chunk/upload")) {
                // 记录分片序号
                uploadedIndexes.push(config.params.chunkIndex);
                return Promise.resolve(okResponse(true));
            }
            if (config.url.endsWith("/chunk/merge")) {
                // 合并返回照片ID 99
                return Promise.resolve(okResponse(99));
            }
            // 出现未预期接口时直接失败
            return Promise.reject(new Error("unexpected url: " + config.url));
        });
        const progress: number[] = [];
        // 5MB 文件超过直传阈值，应走分片上传
        const file = createFile(DIRECT_UPLOAD_THRESHOLD + 3 * 1024 * 1024, "big.jpg");
        const photoId = await uploadPhotoFile(file, {onProgress: (percent) => progress.push(percent)});
        expect(photoId).toBe(99);
        // 三个分片都应上传且顺序完整
        expect(uploadedIndexes.sort((a, b) => a - b)).toEqual([0, 1, 2]);
        // 共调用 1 次初始化 + 3 次分片 + 1 次合并
        expect(mockSeenAxios).toHaveBeenCalledTimes(5);
        // 初始化参数应包含文件名、文件大小与分片大小
        const initConfig = mockSeenAxios.mock.calls.find((call) => call[0].url.endsWith("/chunk/init"))?.[0];
        expect(initConfig.data).toEqual({
            fileName: "big.jpg",
            fileSize: file.size,
            chunkSize: DEFAULT_CHUNK_SIZE,
        });
        // 合并参数应携带上传会话标识
        const mergeConfig = mockSeenAxios.mock.calls.find((call) => call[0].url.endsWith("/chunk/merge"))?.[0];
        expect(mergeConfig.params).toEqual({uploadId: "a".repeat(32)});
        // 最终进度应到达 100%
        expect(progress[progress.length - 1]).toBe(100);
    });

    it("单个分片失败后自动重试成功", async () => {
        let failedOnce = false;
        mockSeenAxios.mockImplementation((config) => {
            if (config.url.endsWith("/chunk/init")) {
                // 初始化为 2 片会话
                return Promise.resolve(okResponse({
                    uploadId: "b".repeat(32),
                    chunkSize: DEFAULT_CHUNK_SIZE,
                    chunkCount: 2,
                    uploadedChunkIndexes: [],
                }));
            }
            if (config.url.endsWith("/chunk/upload")) {
                // 第 1 片首次上传模拟网络失败
                if (config.params.chunkIndex === 1 && !failedOnce) {
                    failedOnce = true;
                    return Promise.reject(new Error("网络异常"));
                }
                return Promise.resolve(okResponse(true));
            }
            return Promise.resolve(okResponse(88));
        });
        // 超过直传阈值的文件按 2 片上传
        const photoId = await uploadPhotoFile(createFile(DIRECT_UPLOAD_THRESHOLD + 1, "retry.jpg"));
        expect(photoId).toBe(88);
        // 初始化 1 次 + 分片 3 次（含 1 次失败重试）+ 合并 1 次
        expect(mockSeenAxios).toHaveBeenCalledTimes(5);
    });

    it("初始化业务失败时抛出服务端中文提示", async () => {
        // 后端返回业务错误
        mockSeenAxios.mockResolvedValueOnce(errorResponse("文件不能超过100MB"));
        await expect(uploadPhotoFile(createFile(DIRECT_UPLOAD_THRESHOLD + 1, "big.jpg")))
            .rejects.toThrow("文件不能超过100MB");
    });

    it("文件大小等于直传阈值走直传，超过阈值则走分片", async () => {
        // 模拟直传成功返回照片ID 11
        mockSeenAxios.mockImplementationOnce(() => Promise.resolve(okResponse(11)));
        // 恰好等于 1MB 的文件应走整文件直传
        const directId = await uploadPhotoFile(createFile(DIRECT_UPLOAD_THRESHOLD, "edge.jpg"));
        expect(directId).toBe(11);
        expect(mockSeenAxios.mock.calls[0][0].url).toBe("/seen/rest-v1/photo/photo/upload");
        // 清空直传调用记录，验证超过阈值 1 字节时走分片
        mockSeenAxios.mockReset();
        mockSeenAxios.mockImplementation((config) => {
            if (config.url.endsWith("/chunk/init")) {
                // 1MB+1 字节按 512KB 分片应分成 3 片
                return Promise.resolve(okResponse({
                    uploadId: "d".repeat(32),
                    chunkSize: DEFAULT_CHUNK_SIZE,
                    chunkCount: 3,
                    uploadedChunkIndexes: [],
                }));
            }
            if (config.url.endsWith("/chunk/upload")) {
                return Promise.resolve(okResponse(true));
            }
            return Promise.resolve(okResponse(22));
        });
        // 超过阈值 1 字节的文件应走分片上传
        const chunkId = await uploadPhotoFile(createFile(DIRECT_UPLOAD_THRESHOLD + 1, "edge-plus.jpg"));
        expect(chunkId).toBe(22);
        expect(mockSeenAxios.mock.calls[0][0].url).toBe("/seen/rest-v1/photo/photo/chunk/init");
        // 初始化请求携带默认 512KB 分片大小
        expect(mockSeenAxios.mock.calls[0][0].data.chunkSize).toBe(DEFAULT_CHUNK_SIZE);
    });

    it("空文件直接抛出错误", async () => {
        await expect(uploadPhotoFile(new File([], "empty.jpg"))).rejects.toThrow("文件为空");
        // 空文件不应发起任何请求
        expect(mockSeenAxios).not.toHaveBeenCalled();
    });

    it("已上传分片会被跳过并计入初始进度", async () => {
        const uploadedIndexes: number[] = [];
        mockSeenAxios.mockImplementation((config) => {
            if (config.url.endsWith("/chunk/init")) {
                // 返回第 0 片已上传，只需上传第 1、2 片
                return Promise.resolve(okResponse({
                    uploadId: "c".repeat(32),
                    chunkSize: DEFAULT_CHUNK_SIZE,
                    chunkCount: 3,
                    uploadedChunkIndexes: [0],
                }));
            }
            if (config.url.endsWith("/chunk/upload")) {
                uploadedIndexes.push(config.params.chunkIndex);
                return Promise.resolve(okResponse(true));
            }
            return Promise.resolve(okResponse(77));
        });
        const progress: number[] = [];
        // 5MB 文件分 3 片，第 0 片已完成
        const photoId = await uploadPhotoFile(createFile(5 * 1024 * 1024, "resume.jpg"), {
            onProgress: (percent) => progress.push(percent),
        });
        expect(photoId).toBe(77);
        // 只上传第 1、2 片
        expect(uploadedIndexes.sort((a, b) => a - b)).toEqual([1, 2]);
        // 初始进度应为第 0 片占比
        expect(progress[0]).toBeGreaterThan(0);
        // 共调用 1 次初始化 + 2 次分片 + 1 次合并
        expect(mockSeenAxios).toHaveBeenCalledTimes(4);
    });
});
