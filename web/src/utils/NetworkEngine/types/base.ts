import { type ApiError } from "../core/ApiError";
import { type FetchConfig } from "./fetch";

export interface BaseHooks {
  beforeRequest?: Array<(req: any, config: BaseConfig) => any | Promise<any>>;
  onError?: Array<(error: ApiError) => void | Promise<void>>;
  onAllSettled?: Array<
    (
      data: any,
      error: ApiError | null,
      config: BaseConfig,
    ) => void | Promise<void>
  >;
}

export interface BaseConfig {
  baseUrl?: string; // 基础 URL
  timeout?: number; // 超时时间（毫秒）
  hooks?: BaseHooks;

  fetch?: Partial<FetchConfig>;
}
