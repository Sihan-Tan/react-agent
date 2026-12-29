/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 16:21:15
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-29 16:08:00
 * @Description: 模拟登录接口
 */
import { defineMock } from "vite-plugin-mock-dev-server";

const authUser = {
  id: "1234567890",
  username: "test",
  phone: "1234567890",
  token: "1234567890",
};

export default defineMock([
  {
    url: "/api/login",
    method: "post",
    body: () => {
      return {
        code: 200,
        message: "success",
        data: authUser,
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
        data: authUser,
      };
    },
  },
  {
    url: "/api/login/phone",
    method: "post",
    body: () => {
      return {
        code: 200,
        message: "success",
        data: authUser,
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
        data: null,
      };
    },
  },
]);
