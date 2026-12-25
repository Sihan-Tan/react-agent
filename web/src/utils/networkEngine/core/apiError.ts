/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-25 14:02:38
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-25 14:14:25
 * @Description: file content
 */

import type { BaseConfig } from "../types/base";

export type ErrorType =
  | "ApiError"
  | "FetchError"
  | "TimeoutError"
  | "AbortError"
  | "SseError"
  | "WebSocketError"
  | "WebTransportError"
  | "UnknownError";

/**
 * 自定义API错误类，用于处理API请求错误
 * 确保 js 引擎能捕获堆栈追踪, 在控制台显示错误信息
 */
export class ApiError<T extends BaseConfig = BaseConfig> extends Error {
  status?: number;
  response?: Response;
  data?: any;
  config?: T;
  type?: ErrorType;

  constructor(
    message: string,
    options: {
      status?: number;
      response?: Response;
      data?: any;
      config?: T;
      type?: ErrorType;
    },
  ) {
    super(message);
    this.status = options.status;
    this.response = options.response;
    this.data = options.data;
    this.config = options.config;
    this.type = options.type || "ApiError";

    // 确保原型链正确
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}
