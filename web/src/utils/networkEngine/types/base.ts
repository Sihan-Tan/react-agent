import type { ApiError } from "../core/apiError";
import type { FetchConfig } from "./fetch";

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
  baseUrl: string;
  timeout: number;

  hooks?: BaseHooks;
  fetch?: Partial<FetchConfig>;
}
