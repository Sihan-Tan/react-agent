import { afterEach, describe, expect, mock, test } from "bun:test";
import NetworkEngine from "../src/utils/NetworkEngine";
import { FetchError } from "../src/utils/NetworkEngine/core/FetchError";
import { BaseEngine } from "../src/utils/NetworkEngine/engines/BaseEngine";
import type { FetchConfig } from "../src/utils/NetworkEngine/types/fetch";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

/**
 * 构造一个可控制的 fetch mock
 * @param impl fetch 实现
 */
function mockFetch(impl: typeof fetch) {
  globalThis.fetch = mock(impl) as typeof fetch;
}

/**
 * 把 fetch 入参统一成 Request，兼容 fetch(url, init) 与 fetch(request)
 * @param input 请求地址或 Request
 * @param init 请求配置
 */
function toRequest(input: RequestInfo | URL, init?: RequestInit) {
  return input instanceof Request ? input : new Request(input, init);
}

describe("NetworkEngine 类型与导出", () => {
  test("FetchError 使用 named export，且可被 instanceof 识别", () => {
    const error = new FetchError("fail", 500);
    expect(error).toBeInstanceOf(FetchError);
    expect(error.name).toBe("FetchError");
  });

  test("NetworkHub 通过 extend 派生子实例", async () => {
    mockFetch(async (input, init) => {
      const url = toRequest(input, init).url;
      return new Response(JSON.stringify({ url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const api = NetworkEngine({ baseUrl: "http://example.com" });
    const child = api.extend({ baseUrl: "/v1" });
    const data = await child.fetch.get<{ url: string }>("/users");

    expect(data.url).toBe("http://example.com/v1/users");
  });
});

describe("BaseEngine.mergeConfig", () => {
  test("合并 Headers 时保留 Headers 类型并让局部配置覆盖同名头", () => {
    const merged = BaseEngine.mergeConfig(
      {
        headers: new Headers({ Accept: "application/json", "X-Base": "1" }),
      } as FetchConfig,
      {
        headers: new Headers({ "X-Base": "2", "X-Local": "1" }),
      },
    );

    expect(merged.headers).toBeInstanceOf(Headers);
    const headers = merged.headers as Headers;
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("X-Base")).toBe("2");
    expect(headers.get("X-Local")).toBe("1");
  });

  test("未传入局部 headers 时会复制 Headers，避免共享引用", () => {
    const headers = new Headers({ Authorization: "Bearer a" });
    const merged = BaseEngine.mergeConfig(
      { headers } as FetchConfig,
      { method: "GET" },
    );

    expect(merged.headers).toBeInstanceOf(Headers);
    expect(merged.headers).not.toBe(headers);
    (merged.headers as Headers).set("Authorization", "Bearer b");
    expect(headers.get("Authorization")).toBe("Bearer a");
  });

  test("FormData 与 Blob 直接覆盖，不会被拆成普通对象", () => {
    const formData = new FormData();
    formData.set("file", "a");
    const blob = new Blob(["hello"], { type: "text/plain" });

    const mergedForm = BaseEngine.mergeConfig(
      { body: new FormData() } as FetchConfig,
      { body: formData },
    );
    const mergedBlob = BaseEngine.mergeConfig(
      { body: new Blob(["old"]) } as FetchConfig,
      { body: blob },
    );

    expect(mergedForm.body).toBe(formData);
    expect(mergedBlob.body).toBe(blob);
  });
});

describe("FetchEngine 请求行为", () => {
  test("baseUrl 与相对路径会正确拼接", async () => {
    mockFetch(async (input, init) => {
      return new Response(JSON.stringify({ url: toRequest(input, init).url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const api = NetworkEngine({ baseUrl: "http://example.com" });
    const data = await api.fetch.get<{ url: string }>("api/login");

    expect(data.url).toBe("http://example.com/api/login");
  });

  test("相对 baseUrl 与未带斜杠路径会正确拼接", () => {
    expect(BaseEngine.joinUrl("/api", "login")).toBe("/api/login");
    expect(BaseEngine.joinUrl("/api", "/login")).toBe("/api/login");
    expect(BaseEngine.joinUrl("/api/", "login")).toBe("/api/login");
  });

  test("post 能保留 Headers 实例中的自定义请求头", async () => {
    mockFetch(async (input, init) => {
      const headers = toRequest(input, init).headers;
      return new Response(
        JSON.stringify({
          token: headers.get("Authorization"),
          contentType: headers.get("Content-Type"),
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    });

    const api = NetworkEngine({});
    const data = await api.fetch.post<{ token: string; contentType: string }>(
      "http://example.com/login",
      { username: "a" },
      { headers: new Headers({ Authorization: "Bearer abc" }) },
    );

    expect(data.token).toBe("Bearer abc");
    expect(data.contentType).toBe("application/json");
  });

  test("超时后抛出 408，并能与手动取消区分", async () => {
    mockFetch((input, init) => {
      const request = toRequest(input, init);
      return new Promise((_, reject) => {
        request.signal.addEventListener("abort", () => {
          reject(
            request.signal.reason ?? new DOMException("Aborted", "AbortError"),
          );
        });
      });
    });

    const api = NetworkEngine({ timeout: 30 });

    try {
      await api.fetch.get("http://example.com/slow");
      throw new Error("should have timed out");
    } catch (error) {
      expect(error).toBeInstanceOf(FetchError);
      expect((error as FetchError).status).toBe(408);
      expect((error as FetchError).name).toBe("TimeoutError");
    }
  });

  test("单次请求的 onError 钩子会被执行，且在抛错前完成", async () => {
    mockFetch(async () => new Response("nope", { status: 500, statusText: "ERR" }));

    const order: string[] = [];
    const api = NetworkEngine({ retry: 0 } as FetchConfig);

    try {
      await api.fetch.get("http://example.com/fail", {
        hooks: {
          onError: [
            async () => {
              await Bun.sleep(20);
              order.push("onError");
            },
          ],
        },
      });
    } catch {
      order.push("catch");
    }

    expect(order).toEqual(["onError", "catch"]);
  });

  test("JSON 解析失败时抛出带响应信息的 FetchError", async () => {
    mockFetch(async () => {
      return new Response("{bad json", {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const api = NetworkEngine({});

    try {
      await api.fetch.get("http://example.com/bad-json");
      throw new Error("should have failed");
    } catch (error) {
      expect(error).toBeInstanceOf(FetchError);
      expect((error as FetchError).status).toBe(200);
      expect((error as FetchError).data).toBe("{bad json");
    }
  });

  test("401 不会重试，500 会按 retry 次数重试", async () => {
    let unauthorizedCalls = 0;
    mockFetch(async () => {
      unauthorizedCalls += 1;
      return new Response("no", { status: 401, statusText: "Unauthorized" });
    });

    const api = NetworkEngine({ retry: 3, retryDelay: 1 } as FetchConfig);
    await expect(api.fetch.get("http://example.com/auth")).rejects.toBeInstanceOf(
      FetchError,
    );
    expect(unauthorizedCalls).toBe(1);

    let serverErrorCalls = 0;
    mockFetch(async () => {
      serverErrorCalls += 1;
      if (serverErrorCalls < 3) {
        return new Response("err", { status: 500, statusText: "ERR" });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const data = await api.fetch.get<{ ok: boolean }>("http://example.com/retry");
    expect(data.ok).toBe(true);
    expect(serverErrorCalls).toBe(3);
  });

  test("重试等待期间 abort 会立即失败", async () => {
    mockFetch(async () => new Response("err", { status: 500, statusText: "ERR" }));

    const controller = new AbortController();
    const api = NetworkEngine({ retry: 2, retryDelay: 200 } as FetchConfig);
    const pending = api.fetch.get("http://example.com/retry-abort", {
      signal: controller.signal,
    });

    await Bun.sleep(20);
    controller.abort();

    const started = Date.now();
    await expect(pending).rejects.toBeInstanceOf(FetchError);
    expect(Date.now() - started).toBeLessThan(150);
  });

  test("成功时 onAllSettled 收到的 error 为 null", async () => {
    mockFetch(async () => {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    let settledError: unknown = "unset";
    const api = NetworkEngine({
      hooks: {
        onAllSettled: [
          (_data, error) => {
            settledError = error;
          },
        ],
      },
    });

    await api.fetch.get("http://example.com/ok");
    expect(settledError).toBeNull();
  });

  test("FormData 上传不会被全局 JSON Content-Type 覆盖", async () => {
    mockFetch(async (input, init) => {
      const request = toRequest(input, init);
      return new Response(
        JSON.stringify({
          contentType: request.headers.get("content-type"),
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    });

    const form = new FormData();
    form.set("file", "abc");
    const api = NetworkEngine({
      baseUrl: "http://example.com",
      fetch: { headers: { "Content-Type": "application/json" } },
    });
    const data = await api.fetch.post<{ contentType: string | null }>(
      "/upload",
      form,
    );

    expect(data.contentType).toContain("multipart/form-data");
  });

  test("工厂方法可直接接收 retry 与 headers", async () => {
    mockFetch(async (input, init) => {
      const request = toRequest(input, init);
      return new Response(
        JSON.stringify({ token: request.headers.get("Authorization") }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    });

    const api = NetworkEngine({
      baseUrl: "http://example.com",
      retry: 1,
      headers: { Authorization: "Bearer factory" },
    });
    const data = await api.fetch.get<{ token: string | null }>("/me");

    expect(data.token).toBe("Bearer factory");
  });

  test("可按 responseType 解析 blob", async () => {
    mockFetch(async () => {
      return new Response("hello-blob", {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    });

    const api = NetworkEngine({});
    const data = await api.fetch.get<Blob>("http://example.com/file", {
      responseType: "blob",
    });

    expect(data).toBeInstanceOf(Blob);
    expect(await data.text()).toBe("hello-blob");
  });

  test("beforeRetry 收到的是当前重试序号", async () => {
    const attempts: number[] = [];
    let calls = 0;
    mockFetch(async () => {
      calls += 1;
      if (calls < 3) {
        return new Response("err", { status: 500, statusText: "ERR" });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const api = NetworkEngine({
      retry: 2,
      retryDelay: 1,
      hooks: {
        beforeRetry: [
          (req, _config, _error, retryCount) => {
            attempts.push(retryCount);
            return req;
          },
        ],
      },
    } as FetchConfig);

    const data = await api.fetch.get<{ ok: boolean }>(
      "http://example.com/retry-hook",
    );
    expect(data.ok).toBe(true);
    expect(attempts).toEqual([1, 2]);
  });
});
