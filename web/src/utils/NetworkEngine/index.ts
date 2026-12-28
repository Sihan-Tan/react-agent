import { ApiError, type ErrorType } from "./core/ApiError";
import { FetchError } from "./core/FetchError";
import { BaseEngine } from "./engines/BaseEngine";
import { FetchEngine } from "./engines/FetchEngine";
import { type NetworkEngineConfig } from "./types/base";
import { type FetchConfig } from "./types/fetch";

/**
 * 网络请求入口，负责根据配置创建 fetch 引擎
 */
class NetworkHub {
  #config: NetworkEngineConfig;
  fetch: FetchEngine;

  /**
   * @param config 全局请求配置
   */
  constructor(config: NetworkEngineConfig) {
    this.#config = config;

    this.fetch = new FetchEngine(
      BaseEngine.mergeConfig(
        config as FetchConfig,
        config.fetch || {},
      ) as FetchConfig,
    );
  }

  /**
   * 基于当前配置派生新的请求实例
   * @param subConfig 局部配置
   */
  extend(subConfig: Partial<NetworkEngineConfig>): NetworkHub {
    const newConfig = BaseEngine.mergeConfig(
      this.#config as FetchConfig,
      subConfig as Partial<FetchConfig>,
    );
    return new NetworkHub(newConfig);
  }
}

/**
 * 创建网络请求实例
 * @param config 全局请求配置
 */
const NetworkEngine = (config: NetworkEngineConfig) => {
  return new NetworkHub(config);
};

export default NetworkEngine;

export { ApiError, type ErrorType, FetchError };
export type { NetworkEngineConfig } from "./types/base";
export type { FetchConfig, FetchResponseType } from "./types/fetch";
