import { ApiError } from "../core/ApiError";
import { type BaseConfig } from "../types/base";

export abstract class BaseEngine<T extends BaseConfig = BaseConfig> {
  protected config: T;

  constructor(config: T) {
    this.config = config;
  }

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
    // 做下浅拷贝
    const result = { ...base } as any;

    for (const key in local) {
      const val = local[key];
      // 处理 hooks
      if (isRoot && key === "hooks" && typeof val === "object") {
        // 确保 hooks 不是被覆盖了，而是合并后形成了一个队列
        result.hooks = this.#mergeHooks(base.hooks || {}, val || {});
      }
      // 处理 baseUrl
      else if (isRoot && key === "baseUrl" && typeof val === "string") {
        result.baseUrl = this.#mergeUrl(base.baseUrl, val);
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

      // 处理普通的嵌套对象比如 header 等
      else if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        !(val instanceof AbortSignal) && // 保护AbortSignal不被合并
        !(val instanceof FormData) // 保护FormData不被合并
      ) {
        result[key] = this.mergeConfig(base[key] as BaseConfig, val, false);
      }

      // 处理其他字段
      else {
        result[key] = val;
      }
    }

    return result;
  }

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

  static #mergeUrl(baseUrl: string = "", localUrl: string = ""): string {
    // 如果 baseUrl 为空，则直接返回 localUrl
    if (!baseUrl) return localUrl;
    if (!localUrl) return baseUrl;

    // 如果 localUrl 是绝对路径，则直接返回 localUrl
    if (localUrl.startsWith("http://") || localUrl.startsWith("https://")) {
      return localUrl;
    }

    // 使用 url 进行拼装
    try {
      return new URL(localUrl, baseUrl).href;
    } catch {
      return baseUrl + localUrl;
    }
  }

  /**
   * 统一的全局处理错误
   */
  protected async handleError(err: ApiError<T>): Promise<void> {
    const hooks = this.config.hooks?.onError;

    // 做埋点日志

    return await this.runNotify(hooks, err);
  }

  /**
   * 通用的监听器方法，并行执行，没有返回值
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

      if (nextResult === undefined || nextResult === null) {
        console.warn("[network-engine]hooks 返回值不能为 undefined 或 null");
      } else {
        processed = nextResult;
      }
    }

    return processed as V;
  }
}
