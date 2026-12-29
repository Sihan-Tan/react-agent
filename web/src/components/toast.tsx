import { createRoot, type Root } from "react-dom/client";
import { useEffect, useRef, useState } from "react";

/**
 * Toast 类型
 */
export type ToastType = "success" | "error" | "warning" | "info" | "loading";

/**
 * 展示 Toast 时的配置
 */
export interface ToastShowOptions {
  type?: ToastType;
  message?: string;
  duration?: number;
}

/**
 * 单条 Toast 数据
 */
interface ToastRecord {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
}

const DEFAULT_DURATION = 3000;
const HOST_ID = "app-toast-root";

/**
 * 各类型对应的默认文案
 */
const DEFAULT_MESSAGE: Record<ToastType, string> = {
  success: "操作成功",
  error: "操作失败，请稍后重试",
  warning: "请注意当前操作",
  info: "提示",
  loading: "加载中...",
};

/**
 * 各类型对应的 daisyUI 样式
 */
const TYPE_CLASS: Record<ToastType, string> = {
  success: "alert-success",
  error: "alert-error",
  warning: "alert-warning",
  info: "alert-info",
  loading: "alert-info",
};

let toastList: ToastRecord[] = [];
let toastRoot: Root | null = null;
const listeners = new Set<() => void>();

/**
 * 通知视图刷新
 */
function emitChange() {
  listeners.forEach((listener) => listener());
}

/**
 * 生成 Toast 唯一 ID
 */
function createToastId() {
  return `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * 规范化 show 入参
 * @param input 文案或配置
 */
function normalizeShowOptions(
  input?: string | ToastShowOptions,
): Required<ToastShowOptions> {
  if (typeof input === "string") {
    return {
      type: "info",
      message: input,
      duration: DEFAULT_DURATION,
    };
  }

  const type = input?.type ?? "info";
  const duration =
    input?.duration ?? (type === "loading" ? 0 : DEFAULT_DURATION);

  return {
    type,
    message: input?.message ?? DEFAULT_MESSAGE[type],
    duration,
  };
}

/**
 * 确保页面上存在 Toast 容器
 */
function ensureHost() {
  if (typeof document === "undefined" || toastRoot) return;

  const host = document.createElement("div");
  host.id = HOST_ID;
  document.body.appendChild(host);
  toastRoot = createRoot(host);
  toastRoot.render(<ToastHost />);
}

/**
 * 单条 Toast 视图，支持倒计时关闭和悬停暂停
 * @param props Toast 数据
 */
function ToastCard({ id, type, message, duration }: ToastRecord) {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (duration <= 0 || paused) return;

    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      toast.destroy(id);
    }, remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAtRef.current),
      );
    };
  }, [duration, id, paused]);

  return (
    <div
      className={`alert ${TYPE_CLASS[type]} shadow-lg w-320 items-start`}
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {type === "loading" ? (
        <span className="loading loading-spinner loading-sm" />
      ) : null}
      <span className="flex-1 text-14 leading-20">{message}</span>
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        aria-label="关闭提示"
        onClick={() => toast.destroy(id)}
      >
        ✕
      </button>
    </div>
  );
}

/**
 * Toast 容器，负责渲染当前全部提示
 */
function ToastHost() {
  const [, setTick] = useState(0);

  useEffect(() => {
    /**
     * 列表变化时触发重渲染
     */
    const handleChange = () => setTick((tick) => tick + 1);
    listeners.add(handleChange);
    return () => {
      listeners.delete(handleChange);
    };
  }, []);

  if (toastList.length === 0) return null;

  return (
    <div className="toast toast-top toast-end z-50 gap-8 p-16">
      {toastList.map((item) => (
        <ToastCard key={item.id} {...item} />
      ))}
    </div>
  );
}

/**
 * Toast 函数组件入口
 */
export const toast = {
  /**
   * 展示一条 Toast
   * @param input 文案或配置
   * @returns Toast ID，可用于手动关闭
   */
  show(input?: string | ToastShowOptions) {
    const options = normalizeShowOptions(input);
    const record: ToastRecord = {
      id: createToastId(),
      ...options,
    };

    toastList = [...toastList, record];
    ensureHost();
    emitChange();
    return record.id;
  },

  /**
   * 销毁 Toast
   * @param id 指定 ID 时只关闭对应项，省略则关闭全部
   */
  destroy(id?: string) {
    toastList = id ? toastList.filter((item) => item.id !== id) : [];
    emitChange();
  },
};

export default toast;
