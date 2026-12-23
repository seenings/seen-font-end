export const API_PHOTO = {
    photoIdToResourcesByCompress: {
        url: "/seen/rest-v1/file/file-content/photo-id-to-resources-by-compress",
        method: "get"
    },
    photoIdToResources: {
        url: "/seen/rest-v1/file/file-content/photo-id-to-resources",
        method: "get"
    },
    uploadPhoto: {
        url: "/seen/rest-v1/photo/photo/upload",
        method: "post",
    },
    uploadPhotos: {
        url: "/rest-v1/photo/photo/uploads",
        method: "post",
    },
    /** 初始化分片上传，返回上传会话与分片信息 */
    chunkInit: {
        url: "/seen/rest-v1/photo/photo/chunk/init",
        method: "post",
    },
    /** 上传单个分片 */
    chunkUpload: {
        url: "/seen/rest-v1/photo/photo/chunk/upload",
        method: "post",
    },
    /** 合并分片并返回照片ID */
    chunkMerge: {
        url: "/seen/rest-v1/photo/photo/chunk/merge",
        method: "post",
    },
    saveMainPhoto: {
        url: "/rest-v1/user/self-info/save-main-photo",
        method: "post",
    },
    originUrlToStream: {
        url: "/seen/rest-v1/qr/qr-share/origin-url-to-stream",
        method: "get",
    }
};
