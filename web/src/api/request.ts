import { toast } from "../components/toast";
import NetworkEngine, { type ApiError } from "../utils/NetworkEngine";

/**
 * 从请求错误中提取可展示文案
 * @param error 请求错误
 */
function getRequestErrorMessage(error: ApiError) {
  const data = error.data;

  if (
    data &&
    typeof data === "object" &&
    "message" in data &&
    typeof data.message === "string" &&
    data.message.trim()
  ) {
    return data.message;
  }

  return "操作失败，请稍后重试";
}

/**
 * 全局请求实例，统一走 NetworkEngine
 */
const request = NetworkEngine({
  baseUrl: import.meta.env.VITE_SERVER_URL,
  timeout: 10000,
  hooks: {
    onError: [
      /**
       * 接口失败时弹出错误提示
       * @param error 请求错误
       */
      (error) => {
        toast.show({
          type: "error",
          message: getRequestErrorMessage(error),
        });
      },
    ],
  },
});

export default request;
