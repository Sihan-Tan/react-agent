import { afterEach, describe, expect, mock, test } from "bun:test";
import { loginApi, loginPhoneApi, logoutApi, registerApi } from "../src/api/auth";
import { toast } from "../src/components/toast";
import { useAuthStore } from "../src/zustand/auth";

const originalFetch = globalThis.fetch;
const originalToastShow = toast.show;

const authUser = {
  id: "1234567890",
  username: "test",
  phone: "1234567890",
  token: "1234567890",
};

afterEach(() => {
  globalThis.fetch = originalFetch;
  toast.show = originalToastShow;
  toast.destroy();
  useAuthStore.getState().clearAuth();
});

/**
 * 把 fetch 入参统一成 Request
 * @param input 请求地址或 Request
 * @param init 请求配置
 */
function toRequest(input: RequestInfo | URL, init?: RequestInit) {
  return input instanceof Request ? input : new Request(input, init);
}

/**
 * mock fetch，并记录最后一次请求
 * @param payload 成功响应体
 */
function mockJsonFetch(
  payload: unknown = {
    code: 200,
    message: "success",
    data: authUser,
  },
) {
  const calls: Array<{
    url: string;
    method: string;
    body: unknown;
    authorization: string | null;
  }> = [];

  globalThis.fetch = mock(async (input, init) => {
    const request = toRequest(input, init);
    const rawBody = await request.clone().text();
    calls.push({
      url: request.url,
      method: request.method,
      body: rawBody ? JSON.parse(rawBody) : undefined,
      authorization: request.headers.get("Authorization"),
    });

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  return calls;
}

describe("auth api", () => {
  test("loginApi 通过 NetworkEngine 发送账号登录请求", async () => {
    const calls = mockJsonFetch();
    const result = await loginApi({ username: "tester", password: "123456" });

    expect(result).toEqual(authUser);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `${import.meta.env.VITE_SERVER_URL}/api/login`,
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toEqual({
      username: "tester",
      password: "123456",
    });
  });

  test("loginApi 成功时不在接口层弹出 toast", async () => {
    mockJsonFetch();
    const show = mock(() => "toast-success");
    toast.show = show;

    await loginApi({ username: "tester", password: "123456" });

    expect(show).not.toHaveBeenCalled();
  });

  test("loginApi 失败时弹出失败 toast 并继续抛错", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(JSON.stringify({ message: "用户名或密码错误" }), {
        status: 401,
        statusText: "Unauthorized",
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const show = mock(() => "toast-error");
    toast.show = show;

    await expect(
      loginApi({ username: "tester", password: "bad" }),
    ).rejects.toBeTruthy();

    expect(show).toHaveBeenCalledWith({
      type: "error",
      message: "用户名或密码错误",
    });
  });

  test("loginApi 在 HTTP 200 但业务码失败时抛错并提示业务文案", async () => {
    mockJsonFetch({
      code: 401,
      message: "用户名或密码错误",
      data: null,
    });
    const show = mock(() => "toast-error");
    toast.show = show;

    await expect(
      loginApi({ username: "tester", password: "bad" }),
    ).rejects.toBeTruthy();

    expect(show).toHaveBeenCalledWith({
      type: "error",
      message: "用户名或密码错误",
    });
  });

  test("已登录时请求会带上 Authorization", async () => {
    useAuthStore.getState().setAuth(authUser);
    const calls = mockJsonFetch();

    await loginApi({ username: "tester", password: "123456" });

    expect(calls[0]?.authorization).toBe("Bearer 1234567890");
  });

  test("registerApi 通过 NetworkEngine 发送注册请求", async () => {
    const calls = mockJsonFetch();
    const result = await registerApi({
      username: "tester",
      password: "123456",
      confirmPassword: "123456",
    });

    expect(result).toEqual(authUser);
    expect(calls[0]?.url).toBe(
      `${import.meta.env.VITE_SERVER_URL}/api/register`,
    );
    expect(calls[0]?.body).toEqual({
      username: "tester",
      password: "123456",
      confirmPassword: "123456",
    });
  });

  test("registerApi 成功时不在接口层弹出 toast", async () => {
    mockJsonFetch();
    const show = mock(() => "toast-success");
    toast.show = show;

    await registerApi({
      username: "tester",
      password: "123456",
      confirmPassword: "123456",
    });

    expect(show).not.toHaveBeenCalled();
  });

  test("loginPhoneApi 通过 NetworkEngine 发送手机登录请求", async () => {
    const calls = mockJsonFetch();
    const result = await loginPhoneApi({ phone: "13800138000", code: "1234" });

    expect(result).toEqual(authUser);
    expect(calls[0]?.url).toBe(
      `${import.meta.env.VITE_SERVER_URL}/api/login/phone`,
    );
    expect(calls[0]?.body).toEqual({
      phone: "13800138000",
      code: "1234",
    });
  });

  test("loginPhoneApi 失败且没有业务文案时由请求钩子弹出默认失败提示", async () => {
    globalThis.fetch = mock(async () => {
      return new Response("fail", {
        status: 500,
        statusText: "Internal Server Error",
      });
    }) as typeof fetch;

    const show = mock(() => "toast-error");
    toast.show = show;

    await expect(
      loginPhoneApi({ phone: "13800138000", code: "0000" }),
    ).rejects.toBeTruthy();

    expect(show).toHaveBeenCalledWith({
      type: "error",
      message: "操作失败，请稍后重试",
    });
  });

  test("logoutApi 发送退出请求", async () => {
    const calls = mockJsonFetch({
      code: 200,
      message: "success",
      data: null,
    });

    await logoutApi();

    expect(calls[0]?.url).toBe(
      `${import.meta.env.VITE_SERVER_URL}/api/logout`,
    );
    expect(calls[0]?.method).toBe("POST");
  });
});
