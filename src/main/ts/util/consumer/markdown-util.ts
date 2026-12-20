/**
 * 轻量 Markdown 渲染工具：把内置的协议 Markdown 文档转成可安全展示的 HTML。
 * 先转义全部 HTML 特殊字符，再仅转换标题、加粗、行内代码、列表、引用与分隔线，
 * 避免第三方协议文本注入脚本。
 *
 * @author 池老师
 */

/**
 * 转义 HTML 特殊字符，防止协议文本被当作标签执行。
 *
 * @param text 原始文本
 * @return 转义后的文本
 */
const escapeHtml = (text: string): string => {
  // 依次替换五类特殊字符，保证属性与文本上下文都安全
  return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
};

/**
 * 渲染行内语法：加粗与行内代码（输入应为已转义文本）。
 *
 * @param text 已转义的单行文本
 * @return 带行内标签的 HTML
 */
const renderInline = (text: string): string => {
  // 先处理 **加粗**，再处理 `行内代码`
  return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`(.+?)`/g, "<code>$1</code>");
};

/**
 * 把 Markdown 文本渲染为 HTML 字符串。
 * 支持：一级/二级/三级标题、无序列表、有序列表、引用、分隔线、段落、加粗、行内代码。
 *
 * @param markdown Markdown 原文
 * @return 可安全用于 v-html 的 HTML 字符串
 */
export const renderMarkdown = (markdown: string): string => {
  // 输出的 HTML 片段列表
  const html: string[] = [];
  // 当前是否处于列表内：none 无、ul 无序、ol 有序
  let listType: "none" | "ul" | "ol" = "none";

  /**
   * 结束当前打开的列表标签。
   */
  const closeList = () => {
    // 只有确实处于列表内才需要闭合
    if (listType !== "none") {
      // 闭合对应列表标签
      html.push(listType === "ul" ? "</ul>" : "</ol>");
      // 复位列表状态
      listType = "none";
    }
  };

  // 按行解析 Markdown
  markdown.split(/\r?\n/).forEach((rawLine) => {
    // 去掉行首尾空白后判断行类型
    const line = rawLine.trim();
    // 空行：结束列表并跳过
    if (line === "") {
      closeList();
      return;
    }
    // 分隔线
    if (/^(-{3,}|\*{3,})$/.test(line)) {
      // 先结束列表再输出分隔线
      closeList();
      html.push("<hr/>");
      return;
    }
    // 标题：按 # 数量映射到 h2/h3/h4
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      // 结束列表后输出标题
      closeList();
      // 标题级别 = # 数量 + 1
      const level = headingMatch[1].length + 1;
      // 输出标题并渲染行内语法
      html.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      return;
    }
    // 引用行
    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      // 结束列表后输出引用块
      closeList();
      // 输出引用内容
      html.push(`<blockquote>${renderInline(quoteMatch[1])}</blockquote>`);
      return;
    }
    // 无序列表项
    const ulMatch = line.match(/^[-*]\s+(.*)$/);
    if (ulMatch) {
      // 必要时打开无序列表
      if (listType !== "ul") {
        // 先关闭其他类型列表
        closeList();
        // 打开无序列表
        html.push("<ul>");
        // 记录列表状态
        listType = "ul";
      }
      // 输出列表项
      html.push(`<li>${renderInline(ulMatch[1])}</li>`);
      return;
    }
    // 有序列表项
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      // 必要时打开有序列表
      if (listType !== "ol") {
        // 先关闭其他类型列表
        closeList();
        // 打开有序列表
        html.push("<ol>");
        // 记录列表状态
        listType = "ol";
      }
      // 输出列表项
      html.push(`<li>${renderInline(olMatch[1])}</li>`);
      return;
    }
    // 普通段落：先结束列表，再输出段落
    closeList();
    // 输出段落并渲染行内语法
    html.push(`<p>${renderInline(line)}</p>`);
  });
  // 文档结束时闭合仍未关闭的列表
  closeList();
  // 拼接为最终 HTML
  return html.join("");
};
