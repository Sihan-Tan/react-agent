/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-29 15:18:26
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-29 16:08:00
 * @Description: 登录态存储
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * 登录用户信息
 */
export interface IAuthState {
  id: string;
  username?: string;
  phone?: string;
  token: string;
}

/**
 * 登录态 store
 */
export interface IAuthStore extends IAuthState {
  setAuth: (auth: IAuthState) => void;
  clearAuth: () => void;
}

const initialState: IAuthState = {
  id: "",
  username: "",
  phone: "",
  token: "",
};

/**
 * 创建可用的持久化存储，测试环境没有 localStorage 时回退到内存
 */
function createAuthStorage() {
  if (typeof localStorage === "undefined") {
    const memory = new Map<string, string>();

    return {
      getItem: (name: string) => memory.get(name) ?? null,
      setItem: (name: string, value: string) => {
        memory.set(name, value);
      },
      removeItem: (name: string) => {
        memory.delete(name);
      },
    };
  }

  return localStorage;
}

export const useAuthStore = create<IAuthStore>()(
  persist(
    (set) => ({
      ...initialState,
      /**
       * 写入登录态
       * @param auth 登录用户信息
       */
      setAuth: (auth: IAuthState) => set({ ...auth }),
      /**
       * 清空登录态
       */
      clearAuth: () => set({ ...initialState }),
    }),
    {
      name: "zustand-auth",
      storage: createJSONStorage(() => createAuthStorage()),
    },
  ),
);
