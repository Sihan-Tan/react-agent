import FetchError from "../core/FetchError";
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

      // 3. 处理响应数据，包含普通 http 响应和 stream 响应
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
      this.handleError(finalError);
      throw finalError;
    } finally {
      if (timer) clearTimeout(timer);

      // 执行 onAllSettled
      await this.runNotify(
        mergedConfig.hooks?.onAllSettled,
        finalData,
        finalError as unknown as FetchError,
        mergedConfig,
      );
    }
  }

  #prepareContext(url: string, config: FetchConfig) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (config.timeout) {
      timer = setTimeout(() => {
        controller.abort(
          new FetchError(
            `${config.baseUrl || ""}${url} request timeout after ${config.timeout}ms`,
            408,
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

  async #sendWithRetry(
    url: string,
    config: FetchConfig,
    signal: AbortSignal,
  ): Promise<Response> {
    // 构造 request 请求
    let request = new Request(`${config.baseUrl || ""}${url}`, {
      ...config,
      signal,
    });

    request = await this.runPipeline(
      config.hooks?.beforeRequest,
      request,
      config,
    );

    // 获取重试次数
    const retryCount = config.retry || 0;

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
          if (err instanceof FetchError) throw err;

          throw new FetchError(
            err.message || "请求被取消了",
            0, // 约定：0 表示请求未达到服务器或者被拦截取消了
            err,
            null,
            config,
          );
        }

        // 2. 如果达到最大的重试次数，统一包装并且抛出错误
        if (i === retryCount) {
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
        console.warn(`第 ${i + 1} 次请求失败，准备重试...`, err.message);

        // 延迟时间自定义，可以是 config 的参数
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // 执行重试逻辑
        request = await this.runPipeline(
          config.hooks?.beforeRetry,
          request,
          config,
          err,
          retryCount,
        );
      }
    }

    throw new Error("未知的重试错误");
  }

  // 辅助方法，把业务逻辑抽离出来
  async #safeParseError(res: Response) {
    try {
      return await res.clone().json();
    } catch (error: any) {
      console.error(error);
      return await res
        .clone()
        .text()
        .catch(() => null);
    }
  }

  async #parseResponse<T>(response: Response, config: FetchConfig): Promise<T> {
    // 运行响应拦截器
    const finalResponse = await this.runPipeline(
      config.hooks?.afterResponse,
      response,
      config,
    );

    // 获取 content-type
    const contentType = finalResponse.headers.get("content-type") || "";

    // 解析普通的 http 请求
    // 安全解析：首先获取文本，而非直接获取 json，避免直接调用 json()出现的空响应或者非 json 数据格式而导致的崩溃
    const text = await finalResponse.text();
    if (contentType.includes("application/json")) {
      return (text ? JSON.parse(text) : null) as T;
    }

    return text as unknown as T;
  }

  /**
   * get 请求
   * @param url
   * @param config
   */
  async get<T>(url: string, config?: FetchConfig): Promise<T> {
    return this.#execute<T>(url, {
      ...config,
      method: "GET",
    } as FetchConfig);
  }

  /**
   * post 请求
   * @param url
   * @param data
   * @param config
   */
  async post<T>(url: string, data?: any, config?: FetchConfig): Promise<T> {
    const isFormData = data instanceof FormData;

    return this.#execute<T>(url, {
      ...config,
      method: "POST",
      body: isFormData ? data : JSON.stringify(data),
      headers: {
        ...(isFormData ? {} : { "Content-type": "application/json" }),
        ...config?.headers,
      },
    } as FetchConfig);
  }
}
