/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-24 10:08:11
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-24 10:19:20
 * @Description: file content
 */
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

export const Route = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <TanStackRouterDevtools position="bottom-right" />
    </>
  ),
});
