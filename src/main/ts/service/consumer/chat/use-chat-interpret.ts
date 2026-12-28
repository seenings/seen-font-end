/**
 * 对话古文解读请求组合式函数：统一管理加载态、错误信息与按对话内容缓存的结果。
 * 聊天窗口自动解读与弹层「重新解读」共用同一份状态，避免重复请求与结果错位。
 *
 * @author 池老师
 */
import {ref} from "vue";
import seenAxios from "../../../http/seen-axios.ts";
import {API_CHAT} from "../../../http/chat-service-api.ts";
import {type R, StatusCode} from "../../../model/sys/api-result.ts";
import type {
  ChatDialogueLine,
  ChatInterpretResult,
} from "../../../model/consumer/chat/chat-interpret.ts";

/**
 * 生成一组对话的内容指纹，内容不变即复用已有解读结果。
 *
 * @param lines 最近文字对话
 * @return 内容指纹
 */
export const buildDialogueKey = (lines: ChatDialogueLine[]): string => {
  // 拼接「发言人 + 内容」作为唯一指纹
  return lines.map((line) => `${line.speaker}:${line.content}`).join("\n");
};

/**
 * 创建对话解读请求状态。
 */
export const useChatInterpret = () => {
  // 是否正在请求大模型
  const loading = ref(false);
  // 错误提示（空串表示无错误）
  const errorMessage = ref("");
  // 最近一次成功的解读结果
  const result = ref<ChatInterpretResult | null>(null);
  // 最近一次成功结果对应的对话指纹
  const lastKey = ref("");
  // 请求序号：只接受最新一次请求的响应，避免慢响应覆盖新结果
  let requestSeq = 0;
  // 当前正在请求的对话指纹，用于拦截同一内容的并发重复请求
  let activeKey = "";

  /**
   * 请求解读最近一段对话。
   *
   * @param lines 最近文字对话（按时间从早到晚）
   * @param force true 表示忽略缓存强制重新解读
   */
  const interpret = (lines: ChatDialogueLine[], force: boolean): void => {
    // 没有可解读的文字对话时不发起请求
    if (lines.length === 0) {
      return;
    }
    // 计算本次对话指纹
    const key = buildDialogueKey(lines);
    // 内容已有成功结果且不是强制刷新时直接复用，不重复调用大模型
    if (!force && result.value && lastKey.value === key) {
      return;
    }
    // 同一内容正在请求中时直接返回，等待已有请求返回即可
    if (loading.value && activeKey === key) {
      return;
    }
    // 记录本次请求序号与指纹
    const seq = ++requestSeq;
    // 标记正在请求的对话内容
    activeKey = key;
    // 进入加载态并清空上次错误提示
    loading.value = true;
    errorMessage.value = "";
    // 结束本次请求：仅最新请求可释放加载态与进行中标记
    const finish = (): void => {
      if (seq !== requestSeq) return;
      loading.value = false;
      activeKey = "";
    };
    // 发起一次解读尝试，失败时最多自动重试一次以吸收大模型偶发异常
    const attempt = (remaining: number): void => {
      // 调用后端解读接口：只提交最近文字对话，不提交整段历史
      seenAxios<R<ChatInterpretResult>>({
        ...API_CHAT.interpretLastDialogue,
        data: {lines},
        // 大模型生成耗时不定（推理较长时会到十几秒），单独放宽超时
        timeout: 180000,
      })
          .then((res) => {
            // 过期响应直接丢弃，避免旧结果覆盖新对话
            if (seq !== requestSeq) return;
            // 业务成功且带有效结果
            if (res.data && res.data.code === StatusCode.SUCCESS && res.data.data) {
              // 保存结果与对应指纹
              result.value = res.data.data;
              lastKey.value = key;
              // 成功后关闭加载态
              finish();
              return;
            }
            // 业务失败且仍有重试次数：稍作延迟后自动重试
            if (remaining > 1) {
              setTimeout(() => {
                // 仅当仍是最新一次请求时才继续重试
                if (seq === requestSeq) attempt(remaining - 1);
              }, 600);
              return;
            }
            // 重试耗尽：展示后端返回的提示并结束加载态
            errorMessage.value = (res.data && res.data.msg) || "对话解读失败，请稍后重试";
            finish();
          })
          .catch(() => {
            // 网络或超时异常：忽略过期请求
            if (seq !== requestSeq) return;
            // 网络失败且仍有重试次数：稍作延迟后自动重试
            if (remaining > 1) {
              setTimeout(() => {
                // 仅当仍是最新一次请求时才继续重试
                if (seq === requestSeq) attempt(remaining - 1);
              }, 600);
              return;
            }
            // 重试耗尽：给出统一友好提示并结束加载态
            errorMessage.value = "对话解读失败，请检查网络后重试";
            finish();
          });
    };
    // 最多尝试两次（首次 + 一次自动重试）
    attempt(2);
  };

  // 暴露状态与请求方法供聊天窗口与弹层使用
  return {loading, errorMessage, result, lastKey, interpret};
};
