export const API_CHAT = {
  pageToUserChatInfo: {
    url: "/seen/rest-v1/chat/chat-user/page-to-user-chat-info",
    method: "post",
  },
  selfUserIdToRecInfo: {
    url: "/seen/rest-v1/chat/friend-info/self-user-id-to-rec-info",
    method: "post",
  },
  selfUserIdToSendInfo: {
    url: "/seen/rest-v1/chat/friend-info/self-user-id-to-send-info",
    method: "post",
  },
  sendChatTextMessage: {
    url: "/seen/rest-v1/chat/chat-user/send-chat-text-message",
    method: "post",
  },
  sendVoiceMessage: {
    url: "/seen/rest-v1/chat/chat-user/send-voice-message",
    method: "post",
  },
  sendPhotoMessage: {
    url: "/seen/rest-v1/chat/chat-user/send-photo-message",
    method: "post",
  },
  /**
   * 推送正在输入的文字草稿（走 seen-socket 的 SSE 长连接，服务端实时转发给对方，不落库）
   */
  pushTypingDraft: {
    url: "/seen/sse-v1/chat/two-chat/typing",
    method: "post",
  },
  historyIdToRemoteChatMessage: {
    url: "/seen/rest-v1/chat/chat-user/history-id-to-remote-chat-message",
    method: "post",
  },
  userIdToHistoryId: {
    url: "/rest-v1/chat/chat-user/user-id-to-history-id",
    method: "post",
  },
  /**
   * 解读最近一段文字对话（后端调用大模型，引入古文并标明篇段出处）
   */
  interpretLastDialogue: {
    url: "/seen/rest-v1/chat/interpret/last-dialogue",
    method: "post",
  },
  /**
   * 记录用户同意对话古文解读隐私保护协议（服务端时态表存储）
   */
  agreeInterpretAgreement: {
    url: "/seen/rest-v1/chat/interpret/agreement/agree",
    method: "post",
  },
  /**
   * 查询用户当前是否已同意指定版本的对话古文解读隐私保护协议
   */
  interpretAgreementAgreed: {
    url: "/seen/rest-v1/chat/interpret/agreement/agreed",
    method: "post",
  },
};
