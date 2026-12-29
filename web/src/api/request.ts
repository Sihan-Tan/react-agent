import { toast } from "../components/toast";
import NetworkEngine, { FetchError, type ApiError } from "../utils/NetworkEngine";
import { useAuthStore } from "../zustand/auth";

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
    beforeRequest: [
      /**
       * 已登录时为请求附加 token
       * @param req 原始请求
       */
      (req: Request) => {
        const token = useAuthStore.getState().token;
        if (!token) return req;

        const headers = new Headers(req.headers);
        headers.set("Authorization", `Bearer ${token}`);
        return new Request(req, { headers });
      },
    ],
    afterResponse: [
      /**
       * HTTP 成功但业务码失败时转为请求错误
       * @param res HTTP 响应
       */
      async (res: Response) => {
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) return res;

        try {
          const payload = await res.clone().json();
          if (
            payload &&
            typeof payload === "object" &&
            "code" in payload &&
            payload.code !== 200
          ) {
            const message =
              typeof payload.message === "string" && payload.message.trim()
                ? payload.message
                : "操作失败，请稍后重试";

            throw new FetchError(message, res.status, res, payload);
          }
        } catch (error) {
          if (error instanceof FetchError) throw error;
        }

        return res;
      },
    ],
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
