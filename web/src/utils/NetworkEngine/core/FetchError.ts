import { type FetchConfig } from "../types/fetch";
import { ApiError, type ErrorType } from "./ApiError";

/**
 * Fetch 请求错误
 */
export class FetchError extends ApiError<FetchConfig> {
  /**
   * @param message 错误信息
   * @param status HTTP 状态码
   * @param response HTTP 响应或原始异常
   * @param data 解析后的错误数据
   * @param config 请求配置
   * @param name 错误类型
   */
  constructor(
    message: string,
    status?: number,
    response?: Response,
    data?: any,
    config?: FetchConfig,
    name: ErrorType = "FetchError",
  ) {
    super(message, status, response, data, config, name);

    Object.setPrototypeOf(this, FetchError.prototype);
  }
}
