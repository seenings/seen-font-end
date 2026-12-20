/**
 * 对话古文解读相关类型。
 * 对应后端 ChatInterpretController 的请求与响应结构。
 *
 * @author 池老师
 */

/**
 * 单条对话：谁说的、说了什么。
 */
export interface ChatDialogueLine {
  /**
   * 发言人：我 / 对方
   */
  speaker: string;
  /**
   * 发言文字
   */
  content: string;
}

/**
 * 单条古文解读：一句古文对应最近对话中的一句话。
 */
export interface ChatInterpretItem {
  /**
   * 对应的发言人（我 / 对方）
   */
  speaker: string;
  /**
   * 对应的对话原句
   */
  dialogue: string;
  /**
   * 古文原句
   */
  quote: string;
  /**
   * 古文出处，精确到篇与段/章，如《论语·学而》第一则
   */
  source: string;
  /**
   * 古文白话释义
   */
  translation: string;
  /**
   * 这句古文如何照见该对话的潜台词与背后含义
   */
  interpretation: string;
}

/**
 * 对话解读结果。
 */
export interface ChatInterpretResult {
  /**
   * 解读所用大模型展示名称
   */
  modelName: string;
  /**
   * 最近对话的整体解读
   */
  overall: string;
  /**
   * 逐条古文解读
   */
  items: ChatInterpretItem[];
  /**
   * 实际参与解读的最近对话条数
   */
  interpretedCount: number;
}
