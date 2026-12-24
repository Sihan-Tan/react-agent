/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 16:21:15
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-24 16:24:02
 * @Description: 模拟登录接口
 */
import { defineMock } from "vite-plugin-mock-dev-server";

export default defineMock([
  {
    url: "/api/login",
    method: "post",
    body: () => {
      return {
        code: 200,
        message: "success",
      };
    },
  },
  {
    url: "/api/register",
    method: "post",
    body: () => {
      return {
        code: 200,
        message: "success",
      };
    },
  },
  {
    url: "/api/logout",
    method: "post",
    body: () => {
      return {
        code: 200,
        message: "success",
      };
    },
  },
]);
