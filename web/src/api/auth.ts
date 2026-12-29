/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 17:41:22
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-29 14:58:00
 * @Description: 认证相关接口
 */
import request from "./request";

/**
 * 认证接口通用返回
 */
export interface AuthResult {
  code: number;
  message: string;
}

/**
 * 账号登录
 * @param data 用户名和密码
 */
export const loginApi = (data: { username: string; password: string }) => {
  return request.fetch.post<AuthResult>("/api/login", data);
};

/**
 * 账号注册
 * @param data 用户名、密码和确认密码
 */
export const registerApi = (data: {
  username: string;
  password: string;
  confirmPassword: string;
}) => {
  return request.fetch.post<AuthResult>("/api/register", data);
};

/**
 * 手机号登录
 * @param data 手机号和验证码
 */
export const loginPhoneApi = (data: { phone: string; code?: string }) => {
  return request.fetch.post<AuthResult>("/api/login/phone", data);
};
