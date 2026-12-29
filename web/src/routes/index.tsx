import { logoutApi } from "@/api/auth";
import { useAuthStore } from "@/zustand/auth";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  /**
   * 未登录时跳转到登录页
   */
  beforeLoad: () => {
    if (!useAuthStore.getState().token) {
      throw redirect({ to: "/login" });
    }
  },
  component: RouteComponent,
});

/**
 * 首页，展示当前登录用户并提供退出
 */
function RouteComponent() {
  const navigate = useNavigate();
  const username = useAuthStore((state) => state.username);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  /**
   * 退出登录并回到登录页
   */
  const handleLogout = async () => {
    try {
      await logoutApi();
    } finally {
      clearAuth();
      navigate({ to: "/login" });
    }
  };

  return (
    <div className="p-16">
      <div>Hello "/"!</div>
      <div className="mt-8">当前用户：{username || "未命名用户"}</div>
      <button className="btn mt-16" type="button" onClick={handleLogout}>
        退出登录
      </button>
    </div>
  );
}
