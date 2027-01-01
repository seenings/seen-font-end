export const API_PUBLIC = {
  validateToken: {
    url: "/seen/public-v1/login/token/validate-token",
    method: "get",
  },
  loginPhone: {
    url: "/seen/public-v1/login/phone",
    method: "post",
  },
  sendCode: {
    url: "/public-v1/login/send-code",
    method: "post",
  },
  // 邮箱验证码注册/登录：发送验证码与登录接口
  sendEmailCode: {
    url: "/seen/public-v1/login/email/send-code",
    method: "post",
  },
  loginEmail: {
    url: "/seen/public-v1/login/email",
    method: "post",
  },
  logout: {
    url: "/seen/public-v1/login/logout",
    method: "post",
  },
  toProvinceAndCity: {
    url: "/public-v1/pub/province/to-province-and-city",
    method: "get",
  },
  // 新版行政区划：民政部发布页直连 + Redis 缓存（默认优先，空结果降级旧省市）
  adminDivisionCascaderTree: {
    url: "/public-v1/pub/admin-division/cascader-tree",
    method: "get",
  },
  adminDivisionActiveVersion: {
    url: "/public-v1/pub/admin-division/active-version",
    method: "get",
  },
  toProvinceAndSchool: {
    url: "/public-v1/pub/school/to-province-and-school",
    method: "get",
  },
  toParentIdToParentName: {
    url: "/public-v1/pub/tag/to-parent-id-to-parent-name",
    method: "get",
  },
  toParentIdToTagId: {
    url: "/public-v1/pub/tag/to-parent-id-to-tag-id",
    method: "get",
  },
  toTagIdToTagName: {
    url: "/public-v1/pub/tag/to-tag-id-to-tag-name",
    method: "get",
  },
};
