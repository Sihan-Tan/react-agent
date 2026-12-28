import { type ApiError } from "../core/ApiError";
import { type BaseConfig } from "./base";

export type FetchResponseType = "json" | "text" | "blob" | "arrayBuffer";

export interface FetchConfig extends BaseConfig, RequestInit {
  retry?: number; // 重试次数
  retryDelay?: number; // 重试间隔（毫秒）
  responseType?: FetchResponseType; // 响应解析类型
  hooks?: BaseConfig["hooks"] & {
    afterResponse?: Array<
      (res: Response, config: FetchConfig) => Response | Promise<Response>
    >;
    beforeRetry?: Array<
      (
        req: Request,
        config: FetchConfig,
        error: ApiError,
        retryCount: number, // 当前重试序号，从 1 开始
      ) => Request | Promise<Request>
    >;
  };
}
