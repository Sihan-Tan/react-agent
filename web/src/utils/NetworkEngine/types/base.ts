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
  afterResponse?: Array<
    (res: Response, config: BaseConfig) => Response | Promise<Response>
  >;
}

export interface BaseConfig {
  baseUrl?: string; // 基础 URL
  timeout?: number; // 超时时间（毫秒）
  hooks?: BaseHooks;

  fetch?: Partial<FetchConfig>;
}

/**
 * NetworkEngine 工厂配置，允许直接传入 fetch 常用字段
 */
export type NetworkEngineConfig = BaseConfig &
  Partial<Omit<FetchConfig, keyof BaseConfig>>;
