import type { ApiError } from "../core/apiError";
import type { BaseConfig } from "../types/base";

export abstract class BaseEngine<T extends BaseConfig = BaseConfig> {
  protected config: T;

  constructor(config: T) {
    this.config = config;
  }

  /**
   * 统一的全局错误处理
   */
  protected async handleError(error: ApiError<T>) {
    const hooks = this.config.hooks?.onError;

    // 做埋点日志

    return await this.runNotify(hooks, error);
  }

  /**
   * 通用的监听器方法，并行执行，没有返回值
   */
  protected async runNotify(
    hooks: Array<(...args: any[]) => void | Promise<void>> | undefined,
    ...args: any[]
  ) {
    if (!hooks || hooks.length === 0) return;

    // 去重
    const _hooks = [...new Set(hooks)];

    // 执行 hooks, 并行执行，确保即使一个 hooks 出错了也不影响其余的 hooks 执行
    await Promise.allSettled(_hooks.map((hook) => hook(...args)));
  }

  /**
   * 执行hooks流程
   */
  protected async runPipeline<V>(
    hooks: Array<(...args: any[]) => V | Promise<V>> | undefined,
    input: V,
    ...args: any[]
  ) {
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

    return processed;
  }
}
