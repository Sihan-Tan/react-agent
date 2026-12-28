import { FetchError } from "../core/FetchError";
import { type FetchConfig } from "../types/fetch";
import { BaseEngine } from "./BaseEngine";

export class FetchEngine extends BaseEngine<FetchConfig> {
  /**
   * 执行请求的核心私有方法
   * @param url 请求路径
   * @param config 请求的配置
   */
  async #execute<T>(url: string, config: FetchConfig): Promise<T> {
    const mergedConfig = this.mergeBaseConfig(config);

    // 1. 准备环境，包含信号和计时器
    const { timer, combinedSignal } = this.#prepareContext(url, mergedConfig);
    // 定义最终的数据，用于 onAllSettled 钩子
    let finalData: T | null = null; // 最终的数据
    let finalError: FetchError | null = null; // 最终的错误

    try {
      // 2. 发送 fetch 请求，并处理重试逻辑
      const response = await this.#sendWithRetry(
        url,
        mergedConfig,
        combinedSignal,
      );

      // 3. 处理响应数据
      finalData = await this.#parseResponse<T>(response, mergedConfig);
      return finalData as T;
    } catch (error: any) {
      // 4. 结算阶段，包含统一错误处理等
      finalError =
        error instanceof FetchError
          ? error
          : new FetchError(
              error.message,
              error.status,
              error,
              error.data,
              mergedConfig,
            );
      await this.handleError(finalError, mergedConfig);
      throw finalError;
    } finally {
      if (timer) clearTimeout(timer);

      // 执行 onAllSettled
      await this.runNotify(
        mergedConfig.hooks?.onAllSettled,
        finalData,
        finalError,
        mergedConfig,
      );
    }
  }

  /**
   * 准备超时控制与合并后的 AbortSignal
   * @param url 请求路径
   * @param config 请求配置
   */
  #prepareContext(url: string, config: FetchConfig) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (config.timeout) {
      timer = setTimeout(() => {
        controller.abort(
          new FetchError(
            `${BaseEngine.joinUrl(config.baseUrl, url)} request timeout after ${config.timeout}ms`,
            408,
            undefined,
            undefined,
            config,
            "TimeoutError",
          ),
        );
      }, config.timeout);
    }

    const signals: AbortSignal[] = [controller.signal];
    if (config.signal instanceof AbortSignal) {
      signals.push(config.signal);
    }

    return {
      timer,
      combinedSignal: AbortSignal.any(signals),
    };
  }

  /**
   * 仅提取 Request 构造所需的 RequestInit 字段
   * @param config 请求配置
   * @param signal 合并后的取消信号
   */
  #createRequestInit(config: FetchConfig, signal: AbortSignal): RequestInit {
    const headers = new Headers(config.headers);

    // FormData 必须让运行时自动生成 multipart boundary
    if (config.body instanceof FormData) {
      headers.delete("Content-Type");
    } else if (
      typeof config.body === "string" &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    return {
      method: config.method,
      headers,
      body: config.body,
      mode: config.mode,
      credentials: config.credentials,
      cache: config.cache,
      redirect: config.redirect,
      referrer: config.referrer,
      referrerPolicy: config.referrerPolicy,
      integrity: config.integrity,
      keepalive: config.keepalive,
      signal,
    };
  }

  /**
   * 判断 HTTP 状态码是否允许重试
   * @param status HTTP 状态码
   */
  #shouldRetryStatus(status?: number): boolean {
    return (
      status === 408 ||
      status === 429 ||
      (status !== undefined && status >= 500)
    );
  }

  /**
   * 将取消或超时转换成 FetchError
   * @param err 原始异常
   * @param signal 取消信号
   * @param config 请求配置
   */
  #toAbortError(err: any, signal: AbortSignal, config: FetchConfig): FetchError {
    if (signal.reason instanceof FetchError) return signal.reason;
    if (err instanceof FetchError) return err;

    return new FetchError(
      err?.message || "请求被取消了",
      0, // 约定：0 表示请求未达到服务器或者被拦截取消了
      err,
      null,
      config,
      "AbortError",
    );
  }

  /**
   * 可被 AbortSignal 打断的重试等待
   * @param ms 等待毫秒数
   * @param signal 取消信号
   * @param config 请求配置
   */
  #waitForRetry(
    ms: number,
    signal: AbortSignal,
    config: FetchConfig,
  ): Promise<void> {
    if (ms <= 0) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);

      /**
       * 等待期间收到取消信号时立即结束
       */
      const onAbort = () => {
        clearTimeout(timer);
        reject(this.#toAbortError(signal.reason, signal, config));
      };

      if (signal.aborted) {
        onAbort();
        return;
      }

      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  /**
   * 发送请求并按策略重试
   * @param url 请求路径
   * @param config 请求配置
   * @param signal 取消信号
   */
  async #sendWithRetry(
    url: string,
    config: FetchConfig,
    signal: AbortSignal,
  ): Promise<Response> {
    let request = new Request(
      BaseEngine.joinUrl(config.baseUrl, url),
      this.#createRequestInit(config, signal),
    );

    request = await this.runPipeline(
      config.hooks?.beforeRequest,
      request,
      config,
    );

    // 获取重试次数
    const retryCount = config.retry || 0;
    const retryDelay = config.retryDelay ?? 1000;

    for (let i = 0; i <= retryCount; i++) {
      try {
        // 1. 发送 fetch 请求
        const response = await fetch(request.clone());

        // 2. 如果请求成功了就返回数据
        if (response.ok) return response;

        // 3. 业务失败的执行逻辑
        const errData = await this.#safeParseError(response);

        throw new FetchError(
          response.statusText,
          response.status,
          response,
          errData,
          config,
        );
      } catch (err: any) {
        // 1. 检查外部信号是否取消（超时或者手动 abort）
        // 如果信号已经触发了，那么就不再重试，抛出错误信息
        if (signal.aborted) {
          throw this.#toAbortError(err, signal, config);
        }

        const retryable =
          !(err instanceof FetchError) || this.#shouldRetryStatus(err.status);

        // 2. 不可重试，或已经达到最大重试次数时直接抛出
        if (!retryable || i === retryCount) {
          if (err instanceof FetchError) throw err;

          throw new FetchError(
            err.message || "请求失败了",
            err.status || -1, // 约定：-1 通常表示网络层面的错误，比如断网了
            err,
            err.data || null,
            config,
          );
        }

        // 3. 决定重试：执行延迟和拦截器
        await this.#waitForRetry(retryDelay, signal, config);

        // 执行重试逻辑
        request = await this.runPipeline(
          config.hooks?.beforeRetry,
          request,
          config,
          err,
          i + 1,
        );
      }
    }

    throw new FetchError("未知的重试错误", -1, undefined, null, config);
  }

  /**
   * 安全解析错误响应体
   * @param res HTTP 响应
   */
  async #safeParseError(res: Response) {
    try {
      return await res.clone().json();
    } catch {
      return await res
        .clone()
        .text()
        .catch(() => null);
    }
  }

  /**
   * 解析成功响应
   * @param response HTTP 响应
   * @param config 请求配置
   */
  async #parseResponse<T>(response: Response, config: FetchConfig): Promise<T> {
    // 运行响应拦截器
    const finalResponse = await this.runPipeline(
      config.hooks?.afterResponse,
      response,
      config,
    );

    if (config.responseType === "blob") {
      return (await finalResponse.blob()) as T;
    }

    if (config.responseType === "arrayBuffer") {
      return (await finalResponse.arrayBuffer()) as T;
    }

    if (config.responseType === "text") {
      return (await finalResponse.text()) as T;
    }

    // 获取 content-type
    const contentType = finalResponse.headers.get("content-type") || "";

    // 解析普通的 http 请求
    // 安全解析：首先获取文本，而非直接获取 json，避免直接调用 json()出现的空响应或者非 json 数据格式而导致的崩溃
    const text = await finalResponse.text();
    const shouldParseJson =
      config.responseType === "json" || contentType.includes("application/json");

    if (shouldParseJson) {
      if (!text) return null as T;

      try {
        return JSON.parse(text) as T;
      } catch {
        throw new FetchError(
          "响应 JSON 解析失败",
          finalResponse.status,
          finalResponse,
          text,
          config,
        );
      }
    }

    return text as unknown as T;
  }

  /**
   * get 请求
   * @param url 请求路径
   * @param config 请求配置
   */
  async get<T>(url: string, config?: FetchConfig): Promise<T> {
    return this.#execute<T>(url, {
      ...config,
      method: "GET",
    } as FetchConfig);
  }

  /**
   * post 请求
   * @param url 请求路径
   * @param data 请求体
   * @param config 请求配置
   */
  async post<T>(url: string, data?: any, config?: FetchConfig): Promise<T> {
    const isFormData = data instanceof FormData;

    return this.#execute<T>(url, {
      ...config,
      method: "POST",
      body: isFormData
        ? data
        : data === undefined
          ? undefined
          : JSON.stringify(data),
    } as FetchConfig);
  }
}
