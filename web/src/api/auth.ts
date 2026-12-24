/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 17:41:22
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-24 17:41:55
 * @Description: 认证相关接口
 */
export const loginApi = async (data: {
  username: string;
  password: string;
}) => {
  return fetch(`${import.meta.env.VITE_SERVER_URL}/api/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
};

export const registerApi = async (data: {
  username: string;
  password: string;
  confirmPassword: string;
}) => {
  return fetch(`${import.meta.env.VITE_SERVER_URL}/api/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
};

export const loginPhoneApi = async (data: { phone: string; code?: string }) => {
  return fetch(`${import.meta.env.VITE_SERVER_URL}/api/login/phone`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
};
