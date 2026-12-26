/**
 * 表单字段标识工具：为无法直接透传属性的第三方组件内部表单控件补齐唯一 id/name，
 * 避免浏览器 DevTools Issues 面板报「A form field element should have an id or name attribute」。
 *
 * @author 池老师
 */

import type {Directive} from "vue";

/** 表单控件选择器：覆盖 input / textarea / select */
const FORM_FIELD_SELECTOR = "input, textarea, select";

/** 指令绑定的字段标识 */
export interface FormFieldIdentity {
  /** 缺失 id 时补入的值（需全局唯一） */
  id: string;
  /** 缺失 name 时补入的值 */
  name: string;
  /** 容器内第几个表单控件（按 DOM 顺序，默认 0） */
  index?: number;
}

/**
 * 给容器的第 index 个表单控件补齐 id 与 name（仅在缺失时写入，不覆盖已有值）。
 *
 * @param container 组件根元素或任意祖先元素
 * @param id        缺失 id 时补入的值
 * @param name      缺失 name 时补入的值
 * @param index     目标控件在容器内的顺序（按 DOM 顺序，默认第一个）
 * @returns 是否命中目标控件
 */
export const ensureFormFieldIdentity = (
    container: Element | null | undefined,
    id: string,
    name: string,
    index = 0,
): boolean => {
  const fields = container?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(FORM_FIELD_SELECTOR);
  const field = fields?.item(index);
  if (!field) {
    return false;
  }
  // 只补缺失字段，保留组件自身（如 Vant Field）已生成的标识
  if (!field.id) {
    field.id = id;
  }
  if (!field.name) {
    field.name = name;
  }
  // 浏览器自动填充识别到 id/name 时要求必须有 autocomplete，缺失时统一补 off 避免 Issues 告警
  if (!field.autocomplete) {
    field.autocomplete = "off";
  }
  return true;
};

/**
 * 指令：v-form-field="{id: 'xxx', name: 'xxx'}"。
 * 挂在 Vant Stepper / Uploader 等组件上（无法把 name/id 直接透传给内部 input），
 * mounted/updated 时为内部缺失标识的表单控件补齐，兼容 v-if 条件渲染的弹层。
 */
export const formFieldDirective: Directive<Element, FormFieldIdentity> = {
  mounted(el, binding) {
    const value = binding.value;
    if (value) {
      ensureFormFieldIdentity(el, value.id, value.name, value.index ?? 0);
    }
  },
  updated(el, binding) {
    const value = binding.value;
    if (value) {
      ensureFormFieldIdentity(el, value.id, value.name, value.index ?? 0);
    }
  },
};

/** 导出指令别名，供 <script setup> 中以 vFormField 命名使用 */
export const vFormField = formFieldDirective;
