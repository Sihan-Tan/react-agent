import { type ApiError } from "../core/ApiError";
import { type BaseConfig } from "./base";

export interface FetchConfig extends BaseConfig, RequestInit {
  retry?: number; // 重试次数
  retryDelay?: number; // 重试间隔（毫秒）
  hooks?: BaseConfig["hooks"] & {
    afterResponse?: Array<
      (res: Response, config: FetchConfig) => Response | Promise<Response>
    >;
    beforeRetry?: Array<
      (
        req: Request,
        config: FetchConfig,
        error: ApiError,
        retryCount: number,
      ) => Request | Promise<Request>
    >;
  };
}
