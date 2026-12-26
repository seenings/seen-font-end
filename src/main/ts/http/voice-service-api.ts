const API_VOICE = {
  /** 根据语音ID读取录音文件（后端统一从 MinIO 输出，不再返回本地静态路径） */
  voiceIdToResources: {
    url: "/seen/rest-v1/file/file-content/voice-id-to-resources",
    method: "get",
  },
  uploadVoice: {
    url: "/seen/rest-v1/voice/voice/upload",
    method: "post",
  },
};

export { API_VOICE };
