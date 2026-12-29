import NetworkEngine from "../utils/NetworkEngine";

/**
 * 全局请求实例，统一走 NetworkEngine
 */
const request = NetworkEngine({
  baseUrl: import.meta.env.VITE_SERVER_URL,
  timeout: 10000,
});

export default request;
