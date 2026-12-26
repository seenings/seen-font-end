/**
 * 语音资源工具：语音文件由 seen-service 文件内容接口从 MinIO 按流输出，
 * 接口经过令牌拦截器校验，直接 fetch 相对地址既会缺少 base 也会缺少 seen-token 参数。
 *
 * @author 池老师
 */
export class VoiceUtil {
    /**
     * 把语音资源地址解析为绝对地址，并追加 seen-token 查询参数（与照片 URL 鉴权方式保持一致）。
     *
     * @param url       语音资源地址（如 /seen/rest-v1/file/file-content/voice-id-to-resources?voiceId=1）
     * @param tokenName 令牌参数名（seen-token）
     * @param token     客户端令牌；为空时不追加
     * @returns 可直接 fetch 的绝对地址
     */
    static withTokenQuery(url: string, tokenName: string, token: string): string {
        // 相对地址需要基准地址（浏览器取当前页面地址），否则 new URL 会抛 TypeError
        const base = typeof window !== "undefined" ? window.location.href : "http://localhost/";
        const target = new URL(url, base);
        if (token) {
            target.searchParams.set(tokenName, token);
        }
        return target.toString();
    }
}
