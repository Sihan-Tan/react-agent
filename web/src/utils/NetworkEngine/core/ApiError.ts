import { type BaseConfig } from "../types/base";

export type ErrorType =
  | "ApiError"
  | "FetchError"
  | "TimeoutError"
  | "AbortError"
  | "SseError"
  | "WebSocketError"
  | "WebTransportError";

/**
 * 自定义 Api 错误
 * 确保 js 引擎能捕获堆栈追踪，在控制台显示错误信息
 */
export class ApiError<T extends BaseConfig = BaseConfig> extends Error {
  status?: number; // http 状态码
  response?: Response; // http 响应对象
  data?: any; // api 返回数据
  config?: T; // 请求配置

  constructor(
    message: string,
    status?: number,
    response?: Response,
    data?: any,
    config?: T,
    name?: ErrorType,
  ) {
    super(message);
    this.status = status;
    this.response = response;
    this.data = data;
    this.config = config;
    this.name = name || "ApiError";

    // 修复原型链，确保 instanceof 能正常工作
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}
