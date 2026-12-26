/**
 * 录音与音频处理工具：录音能力检测、错误文案归一、音频时长解析。
 *
 * @author 池老师
 */
export interface RecordingEnv {
    // 浏览器是否暴露 navigator.mediaDevices（非安全上下文通常为 undefined）
    hasMediaDevices: boolean;
    // 是否存在 getUserMedia 方法
    hasGetUserMedia: boolean;
    // 是否存在 MediaRecorder 构造器
    hasMediaRecorder: boolean;
    // 是否为安全上下文（HTTPS / localhost / 127.0.0.1）
    isSecureContext: boolean;
}

export interface RecordingSupport {
    // 是否支持录音
    supported: boolean;
    // 不支持时的用户提示文案，支持时为空串
    message: string;
}

export class MediaUtil {
    /**
     * 读取当前浏览器录音环境（拆成纯数据结构，便于单测注入替身）。
     */
    static detectRecordingEnv(): RecordingEnv {
        // 非浏览器环境（如 SSR / Node 单测）没有 navigator，统一按缺失处理
        const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
        return {
            // mediaDevices 在 http 非安全上下文下为 undefined
            hasMediaDevices: !!mediaDevices,
            // 方法级检测，防止旧浏览器只挂空对象
            hasGetUserMedia: typeof mediaDevices?.getUserMedia === "function",
            // 录音器构造器是否可用
            hasMediaRecorder: typeof MediaRecorder !== "undefined",
            // 无 window 视为非安全环境
            isSecureContext: typeof window !== "undefined" && window.isSecureContext !== false,
        };
    }

    /**
     * 检测是否具备录音能力，并返回可直接展示给用户的提示文案。
     */
    static checkRecordingSupport(env: RecordingEnv = MediaUtil.detectRecordingEnv()): RecordingSupport {
        // 非安全上下文（如 http:// 局域网 IP）下浏览器会隐藏 mediaDevices，必须前置拦截
        if (!env.isSecureContext || !env.hasMediaDevices || !env.hasGetUserMedia) {
            return {
                supported: false,
                message: "当前页面非 HTTPS 安全环境，浏览器不支持录音，请改用 HTTPS 或 localhost 访问",
            };
        }
        // 有麦克风接口但缺少 MediaRecorder 时同样无法录音
        if (!env.hasMediaRecorder) {
            return {
                supported: false,
                message: "当前浏览器不支持录音功能，请升级浏览器或更换 Chrome / Safari",
            };
        }
        // 能力齐全
        return {supported: true, message: ""};
    }

    /**
     * 将 getUserMedia / MediaRecorder 的异常转换为用户可理解的提示。
     */
    static describeRecordingError(error: unknown): string {
        // 按 DOMException.name 区分权限、设备缺失、设备占用等场景
        const name = (error as {name?: string} | null)?.name ?? "";
        switch (name) {
            case "NotAllowedError":
            case "PermissionDeniedError":
            case "SecurityError":
                return "麦克风权限被拒绝，请在浏览器或系统设置中允许访问麦克风后重试";
            case "NotFoundError":
            case "DevicesNotFoundError":
                return "未检测到可用的麦克风设备";
            case "NotReadableError":
            case "TrackStartError":
                return "麦克风被其他应用占用或无法读取，请关闭占用后重试";
            case "NotSupportedError":
                return "当前环境不支持音频录制";
            default:
                return "录音启动失败，请检查麦克风权限后重试";
        }
    }

    /**
     * 释放麦克风流：逐个停止音轨，关闭浏览器录音指示灯并归还设备占用。
     */
    static stopStream(stream: MediaStream | null | undefined): void {
        // 空值安全；getTracks 兼容性保护
        stream?.getTracks?.().forEach((track) => track.stop());
    }

    /**
     * 按音频 MIME 推断文件扩展名：Chrome 录制 webm/opus，Safari 录制 mp4/m4a。
     */
    static audioExtension(mimeType: string): string {
        // 统一小写后按常见容器匹配
        const lowered = (mimeType || "").toLowerCase();
        if (lowered.includes("mp4") || lowered.includes("m4a") || lowered.includes("aac")) {
            return "m4a";
        }
        // audio/webm;codecs=opus 同时含 opus 字样，必须先按容器判断
        if (lowered.includes("webm")) {
            return "webm";
        }
        if (lowered.includes("ogg") || lowered.includes("opus")) {
            return "ogg";
        }
        if (lowered.includes("mpeg") || lowered.includes("mp3")) {
            return "mp3";
        }
        if (lowered.includes("wav")) {
            return "wav";
        }
        // 默认按 Chrome MediaRecorder 的默认容器 webm 处理
        return "webm";
    }

    /**
     * 将录音/下载的 Blob 包装成保留 MIME 类型的音频 File。
     * 直接用 new File([blob], "filename.txt") 会丢失 type，blob URL 无类型时浏览器可能无法播放。
     */
    static audioFileFromBlob(blob: Blob, baseName = "chat-record"): File {
        const rawType = (blob.type || "").split(";")[0].trim().toLowerCase();
        // 服务端静态资源可能返回 video/webm 或 application/octet-stream，统一收敛成可播放的音频类型
        let type = blob.type;
        if (!rawType.startsWith("audio/")) {
            if (rawType === "" || rawType.includes("webm")) {
                type = "audio/webm";
            } else if (rawType.includes("mp4") || rawType.includes("m4a") || rawType.includes("aac")) {
                // Safari/部分服务端录制或返回 video/mp4，统一成标准音频 MIME
                type = "audio/mp4";
            } else if (rawType.includes("ogg")) {
                type = "audio/ogg";
            } else {
                type = `audio/${MediaUtil.audioExtension(rawType)}`;
            }
        }
        return new File([blob], `${baseName}.${MediaUtil.audioExtension(type)}`, {type});
    }

    /**
     * 解析音频 URL 的时长（秒，向上取整）；解码失败返回 0，避免影响消息展示与播放。
     */
    static audioDurationFromUrl(url: string): Promise<number> {
        // 兼容旧版 Safari 的 webkitAudioContext 前缀
        const AudioContextCtor = typeof AudioContext !== "undefined"
            ? AudioContext
            : (globalThis as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        // 不支持 Web Audio 的环境直接返回 0
        if (!AudioContextCtor) {
            return Promise.resolve(0);
        }
        const audioContext = new AudioContextCtor();
        // 仅使用 Web Audio 解码，无需申请麦克风权限
        return fetch(url)
            .then((res) => res.arrayBuffer())
            .then((arrayBuffer) => audioContext.decodeAudioData(arrayBuffer))
            .then((audioBuffer) => Math.ceil(audioBuffer.duration))
            .catch(() => 0)
            // 解码结束关闭上下文，避免重复解析累积占用音频资源
            .finally(() => {
                try {
                    void audioContext.close().catch(() => undefined);
                } catch {
                    // 某些实现 close 可能同步抛错，忽略即可
                }
            });
    }
}
