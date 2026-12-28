import { type ApiError } from "../core/ApiError";
import { type BaseConfig } from "../types/base";

/**
 * 判断是否为可递归合并的普通对象
 * @param value 待判断的值
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * 合并请求头，局部配置覆盖同名头
 * @param baseHeaders 全局请求头
 * @param localHeaders 局部请求头
 */
function mergeHeaders(
  baseHeaders?: HeadersInit,
  localHeaders?: HeadersInit,
): Headers {
  const headers = new Headers(baseHeaders);
  if (localHeaders) {
    new Headers(localHeaders).forEach((value, key) => {
      headers.set(key, value);
    });
  }
  return headers;
}

export abstract class BaseEngine<T extends BaseConfig = BaseConfig> {
  protected config: T;

  constructor(config: T) {
    this.config = config;
  }

  /**
   * 合并实例配置与单次请求配置
   * @param local 局部配置
   */
  protected mergeBaseConfig(local: Partial<T> = {}): T {
    return BaseEngine.mergeConfig(this.config, local) as T;
  }

  /**
   * 核心方法，用于合并全局配置以及局部配置
   * @param base 全局配置
   * @param local 局部配置
   * @param isRoot 根节点
   * @returns 合并后的配置
   */
  public static mergeConfig<T extends BaseConfig>(
    base: T,
    local: Partial<T> = {},
    isRoot: boolean = true,
  ): T {
    // 做下浅拷贝，并复制 headers，避免共享同一份引用
    const result = { ...base } as any;
    if ((base as FetchHeadersConfig).headers) {
      result.headers = new Headers((base as FetchHeadersConfig).headers);
    }

    for (const key in local) {
      const val = local[key];
      // 处理 hooks
      if (isRoot && key === "hooks" && typeof val === "object") {
        // 确保 hooks 不是被覆盖了，而是合并后形成了一个队列
        result.hooks = this.#mergeHooks(base.hooks || {}, val || {});
      }
      // 处理 baseUrl
      else if (isRoot && key === "baseUrl" && typeof val === "string") {
        result.baseUrl = this.joinUrl(base.baseUrl, val);
      }
      // 处理请求头
      else if (key === "headers" && val) {
        result.headers = mergeHeaders(
          (base as FetchHeadersConfig).headers,
          val as HeadersInit,
        );
      }
      // 处理一些嵌套对象，比如 fetch、sse、ws 等
      else if (
        isRoot &&
        val &&
        ["fetch", "sse", "ws"].includes(key) &&
        typeof val === "object"
      ) {
        const baseForEngine = {
          ...(base[key] || {}),
          hooks: this.#mergeHooks(
            base.hooks || {},
            (base[key] as any)?.hooks || {},
          ),
          baseUrl: (base[key] as any)?.baseUrl || base.baseUrl,
        };

        result[key] = this.mergeConfig(baseForEngine, val);
      }
      // 仅合并普通对象，Headers / FormData / Blob 等特殊对象直接覆盖
      else if (isPlainObject(val)) {
        result[key] = this.mergeConfig(
          ((base as any)[key] as BaseConfig) || ({} as BaseConfig),
          val as Partial<BaseConfig>,
          false,
        );
      }
      // 处理其他字段
      else {
        result[key] = val;
      }
    }

    return result;
  }

  /**
   * 拼接基础地址与请求路径
   * @param baseUrl 基础 URL
   * @param localUrl 局部 URL 或请求路径
   */
  public static joinUrl(baseUrl: string = "", localUrl: string = ""): string {
    if (!localUrl) return baseUrl;
    if (!baseUrl) return localUrl;

    // 如果 localUrl 是绝对路径，则直接返回 localUrl
    if (localUrl.startsWith("http://") || localUrl.startsWith("https://")) {
      return localUrl;
    }

    const isAbsoluteBase =
      baseUrl.startsWith("http://") || baseUrl.startsWith("https://");

    if (isAbsoluteBase) {
      try {
        const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
        const normalizedLocal = localUrl.startsWith("/")
          ? localUrl.slice(1)
          : localUrl;
        return new URL(normalizedLocal, normalizedBase).href;
      } catch {
        // 绝对地址解析失败时，继续走相对路径拼接
      }
    }

    if (localUrl.startsWith("?") || localUrl.startsWith("#")) {
      return `${baseUrl}${localUrl}`;
    }

    const normalizedBase = baseUrl.endsWith("/")
      ? baseUrl.slice(0, -1)
      : baseUrl;
    const normalizedLocal = localUrl.startsWith("/")
      ? localUrl
      : `/${localUrl}`;
    return `${normalizedBase}${normalizedLocal}`;
  }

  /**
   * 合并 hooks 队列
   * @param targetHooks 已有 hooks
   * @param sourceHooks 新增 hooks
   */
  static #mergeHooks(targetHooks: any, sourceHooks: any) {
    // 做下浅拷贝
    const merged = { ...targetHooks };

    // 获取所有的 hooks 的 keys，并且获取他们的并集
    const allKeys = new Set([
      ...Reflect.ownKeys(targetHooks),
      ...Reflect.ownKeys(sourceHooks),
    ]);

    allKeys.forEach((key) => {
      const targetHook = targetHooks[key] || [];
      const sourceHook = sourceHooks[key] || [];

      const targetArray = Array.isArray(targetHook) ? targetHook : [targetHook];
      const sourceArray = Array.isArray(sourceHook) ? sourceHook : [sourceHook];

      // 按顺序执行 hooks，before 开发的 hooks 执行顺序从全局到局部，其余的从局部到全局
      const combined =
        typeof key === "string" && key.startsWith("before")
          ? [...targetArray, ...sourceArray]
          : [...sourceArray, ...targetArray];

      // 去重
      merged[key] = [...new Set(combined)];
    });

    return merged;
  }

  /**
   * 统一的全局处理错误
   * @param err 请求错误
   * @param config 本次请求配置，默认使用实例配置
   */
  protected async handleError(
    err: ApiError<T>,
    config: T = this.config,
  ): Promise<void> {
    const hooks = config.hooks?.onError;

    return await this.runNotify(hooks, err);
  }

  /**
   * 通用的监听器方法，并行执行，没有返回值
   * @param hooks 钩子函数数组
   * @param args 传给钩子的参数
   */
  protected async runNotify(
    hooks: Array<(...args: any[]) => void | Promise<void>> | undefined,
    ...args: any[]
  ): Promise<void> {
    if (!hooks || hooks.length === 0) return;

    // 去重
    const _hooks = [...new Set(hooks)];

    // 执行 hooks, 并行执行，确保即使一个 hooks 出错了也不影响其余的 hooks 执行
    await Promise.allSettled(_hooks.map((hook) => hook(...args)));
  }

  /**
   * 通用的拦截器函数，执行流水线操作
   * @param hooks 钩子函数数组
   * @param input 初始对象，比如 Request、Response 等
   * @param args 额外的参数比如 config、error 等
   */
  protected async runPipeline<V>(
    hooks: Array<(...args: any[]) => V | Promise<V>> | undefined,
    input: V,
    ...args: any[]
  ): Promise<V> {
    let processed = input; // 处理后的值

    if (!hooks || hooks.length === 0) return processed;

    // 遍历 hooks，依次执行
    for (const hook of hooks) {
      const nextResult = await hook(processed, ...args);

      if (nextResult !== undefined && nextResult !== null) {
        processed = nextResult;
      }
    }

    return processed as V;
  }
}

/**
 * 带 headers 的配置，便于合并 RequestInit.headers
 */
interface FetchHeadersConfig {
  headers?: HeadersInit;
}
