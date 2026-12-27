export const API_BASIC_INFO = {
    saveBasicInfo: {
        url: "/seen/rest-v1/user/basic-info/save-basic-info",
        method: "post",
    },
    saveTag: {
        url: "/rest-v1/user/self-info/save-tag",
        method: "post",
    },
    userIdToUserMainInfo: {
        url: "/seen/rest-v1/user/info/user-id-to-user-main-info",
        method: "post",
    },
    userIdToRecommendUserId: {
        url: "/seen/rest-v1/zone/tag/user-id-to-recommend-user-id",
        method: "post",
    },
    userIdToPrimaryPhotoId: {
        url: "/seen/rest-v1/user/article/user-id-to-primary-photo-id",
        method: "post",
    },
    userIdToAuthInfo: {
        url: "/rest-v1/user/info/user-id-to-auth-info",
        method: "post",
    },
    userIdToTagName: {
        url: "/seen/rest-v1/user/info/user-id-to-tag-name",
        method: "post",
    },
    userIdToPersonIntroduce: {
        url: "/seen/rest-v1/user/info/user-id-to-person-introduce",
        method: "post",
    },
    textIdToContent: {
        url: "/seen/rest-v1/chat/history/text-id-to-content",
        method: "post",
    },
    destUserIdToThumb: {
        url: "/seen/rest-v1/user/info/dest-user-id-to-thumb",
        method: "post",
    },
    destUserIdToFocus: {
        url: "/seen/rest-v1/user/info/dest-user-id-to-focus",
        method: "post",
    },
    userIdToUserIntroduceInfo: {
        url: "/seen/rest-v1/user/info/user-id-to-user-introduce-info",
        method: "post",
    },
    selfUserInfo: {
        url: "/seen/rest-v1/user/info/self-user-info",
        method: "get",
    },
    introduceTypeIndexToPersonIntroduce: {
        url: "/seen/rest-v1/user/info/introduce-type-index-to-person-introduce",
        method: "post",
    },
    savePersonIntroduce: {
        url: "/rest-v1/user/info/save-person-introduce",
        method: "post",
    },
    savePrimaryPhoto: {
        url: "/seen/rest-v1/user/self-info/save-primary-photo",
        method: "post",
    },
    saveBasicInformationAll: {
        url: "/rest-v1/user/self-info/save-basic-information-all",
        method: "post",
    },
    selfUserIdToContactInformation: {
        url: "/rest-v1/user/self-info/self-user-id-to-contact-information",
        method: "post",
    },
    selfUserIdToEducationAndWork: {
        url: "/rest-v1/user/self-info/self-user-id-to-education-and-work",
        method: "post",
    },
    selfUserIdToBasicInformation: {
        url: "/rest-v1/user/self-info/self-user-id-to-basic-information",
        method: "post",
    },
    selfUserIdToMainPhoto: {
        url: "/seen/rest-v1/user/self-info/self-user-id-to-main-photo",
        method: "post",
    },
    selfUserIdToMainPagePhoto: {
        url: "/seen/rest-v1/user/self-info/self-user-id-to-main-page-photo",
        method: "post",
    },
    selfUserIdToTagId: {
        url: "/rest-v1/user/self-info/self-user-id-to-tag-id",
        method: "post",
    },
    /** 查询当前用户时区偏好（IANA 时区名，未设置返回 null 表示跟随设备） */
    selfTimeZone: {
        url: "/seen/rest-v1/user/self-info/self-time-zone",
        method: "post",
    },
    /** 按输入关键字联想公司名称（关键字为空时后端直接返回空列表） */
    suggestCompanyName: {
        url: "/rest-v1/user/company-name/suggest",
        method: "get",
    },
    /** 上报用户确认的公司名称（词库不存在时写入 Redis 并异步落库 MySQL） */
    recordCompanyName: {
        url: "/rest-v1/user/company-name/record",
        method: "post",
    },
    /** 保存当前用户时区偏好（timeZone 为空表示恢复跟随设备） */
    saveTimeZone: {
        url: "/seen/rest-v1/user/self-info/save-time-zone",
        method: "post",
    },
};
