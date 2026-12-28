import { ApiError, ErrorType } from "./core/ApiError";
import FetchError from "./core/FetchError";
import { BaseEngine } from "./engines/BaseEngine";
import { FetchEngine } from "./engines/FetchEngine";
import { BaseConfig } from "./types/base";

// 单例模式-全局实例
class NetworkHub {
  #config: BaseConfig;
  fetch: FetchEngine;

  constructor(config: BaseConfig) {
    this.#config = config;

    this.fetch = new FetchEngine(
      BaseEngine.mergeConfig(config, config.fetch || {}),
    );
  }

  /**
   *  baseApi--》fetchApi，实现 api 的继承
   * @param subConfig 配置项
   * @returns
   */
  extends(subConfig: Partial<BaseConfig>): NetworkHub {
    const newConfig = BaseEngine.mergeConfig(
      this.#config,
      subConfig,
    );
    return new NetworkHub(newConfig);
  }
}

const NetworkEngine = (config: BaseConfig) => {
  return new NetworkHub(config);
};

export default NetworkEngine;

export { ApiError, type ErrorType, FetchError };
