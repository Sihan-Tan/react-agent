import { afterEach, describe, expect, test } from "bun:test";
import { useAuthStore } from "../src/zustand/auth";

const authUser = {
  id: "1234567890",
  username: "test",
  phone: "1234567890",
  token: "1234567890",
};

afterEach(() => {
  useAuthStore.getState().clearAuth();
});

describe("auth store", () => {
  test("setAuth 会写入完整登录态", () => {
    useAuthStore.getState().setAuth(authUser);

    expect(useAuthStore.getState()).toMatchObject(authUser);
  });

  test("clearAuth 会清空登录态", () => {
    useAuthStore.getState().setAuth(authUser);
    useAuthStore.getState().clearAuth();

    expect(useAuthStore.getState().token).toBe("");
    expect(useAuthStore.getState().id).toBe("");
  });
});
