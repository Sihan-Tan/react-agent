/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 17:41:22
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-29 16:08:00
 * @Description: 认证相关接口
 */
import request from "./request";

/**
 * 登录用户信息
 */
export interface AuthUser {
  id: string;
  username?: string;
  phone?: string;
  token: string;
}

/**
 * 认证接口通用返回
 */
export interface AuthResult {
  code: number;
  message: string;
  data: AuthUser | null;
}

/**
 * 校验并取出登录用户信息
 * @param result 认证接口返回
 */
function unwrapAuthUser(result: AuthResult): AuthUser {
  if (!result?.data?.id || !result.data.token) {
    throw new Error(result?.message || "认证失败，请稍后重试");
  }

  return result.data;
}

/**
 * 账号登录
 * @param data 用户名和密码
 */
export const loginApi = async (data: {
  username: string;
  password: string;
}) => {
  const result = await request.fetch.post<AuthResult>("/api/login", data);
  return unwrapAuthUser(result);
};

/**
 * 账号注册
 * @param data 用户名、密码和确认密码
 */
export const registerApi = async (data: {
  username: string;
  password: string;
  confirmPassword: string;
}) => {
  const result = await request.fetch.post<AuthResult>("/api/register", data);
  return unwrapAuthUser(result);
};

/**
 * 手机号登录
 * @param data 手机号和验证码
 */
export const loginPhoneApi = async (data: { phone: string; code?: string }) => {
  const result = await request.fetch.post<AuthResult>("/api/login/phone", data);
  return unwrapAuthUser(result);
};

/**
 * 退出登录
 */
export const logoutApi = async () => {
  return request.fetch.post<AuthResult>("/api/logout");
};
