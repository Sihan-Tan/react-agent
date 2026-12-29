/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 17:41:22
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-29 14:50:00
 * @Description: 认证相关接口
 */
import { toast } from "../components/toast";
import request from "./request";

/**
 * 认证接口通用返回
 */
export interface AuthResult {
  code: number;
  message: string;
}

/**
 * 从请求错误中提取可展示文案
 * @param error 请求抛出的错误
 * @param fallback 没有业务文案时的默认提示
 */
function getAuthErrorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "data" in error &&
    error.data &&
    typeof error.data === "object" &&
    "message" in error.data &&
    typeof error.data.message === "string" &&
    error.data.message.trim()
  ) {
    return error.data.message;
  }

  return fallback;
}

/**
 * 包装认证请求，成功或失败时弹出对应 toast
 * @param requestFn 实际请求
 * @param successMessage 成功提示
 * @param failMessage 失败默认提示
 */
async function withAuthToast<T>(
  requestFn: () => Promise<T>,
  successMessage: string,
  failMessage: string,
) {
  try {
    const result = await requestFn();
    toast.show({ type: "success", message: successMessage });
    return result;
  } catch (error) {
    toast.show({
      type: "error",
      message: getAuthErrorMessage(error, failMessage),
    });
    throw error;
  }
}

/**
 * 账号登录
 * @param data 用户名和密码
 */
export const loginApi = (data: { username: string; password: string }) => {
  return withAuthToast(
    () => request.fetch.post<AuthResult>("/api/login", data),
    "登录成功",
    "登录失败，请稍后重试",
  );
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
  return withAuthToast(
    () => request.fetch.post<AuthResult>("/api/register", data),
    "注册成功",
    "注册失败，请稍后重试",
  );
};

/**
 * 手机号登录
 * @param data 手机号和验证码
 */
export const loginPhoneApi = (data: { phone: string; code?: string }) => {
  return withAuthToast(
    () => request.fetch.post<AuthResult>("/api/login/phone", data),
    "登录成功",
    "登录失败，请稍后重试",
  );
};
