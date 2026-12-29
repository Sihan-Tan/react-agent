import { loginApi, loginPhoneApi, registerApi } from "@/api/auth";
import loginBg from "@/assets/imgs/bg_login_form.jpeg";
import githubIcon from "@/assets/svg/github.svg";
import { toast } from "@/components/toast";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/login")({
  component: RouteComponent,
});

function RouteComponent() {
  const [isLogin, setIsLogin] = useState(true);
  const navigate = useNavigate();

  const loginMutation = useMutation({
    mutationFn: loginApi,
    onSuccess: (data) => {
      console.log(data);
      toast.show({ type: "success", message: "登录成功" });
      navigate({ to: "/" });
    },
    onError: (error) => {
      console.log(error);
    },
  });

  const registerMutation = useMutation({
    mutationFn: registerApi,
    onSuccess: (data) => {
      console.log(data);
      toast.show({ type: "success", message: "注册成功" });
      navigate({ to: "/" });
    },
    onError: (error) => {
      console.log(error);
    },
  });

  const loginPhoneMutation = useMutation({
    mutationFn: loginPhoneApi,
    onSuccess: (data) => {
      console.log(data);
      toast.show({ type: "success", message: "登录成功" });
      navigate({ to: "/" });
    },
    onError: (error) => {
      console.log(error);
    },
  });

  const handleLogin = (formData: FormData) => {
    loginMutation.mutate({
      username: formData.get("username") as string,
      password: formData.get("password") as string,
    });
  };

  const handleRegister = (formData: FormData) => {
    registerMutation.mutate({
      username: formData.get("username") as string,
      password: formData.get("password") as string,
      confirmPassword: formData.get("confirmPassword") as string,
    });
  };

  const handleLoginPhone = (formData: FormData) => {
    loginPhoneMutation.mutate({
      phone: formData.get("phone") as string,
      code: formData.get("code") as string,
    });
  };

  const renderAccountLoginForm = ({
    showConfirmPassword = false,
    isRegister = false,
  }) => {
    return (
      <>
        <input
          type="radio"
          name="my_tabs_2"
          className="tab"
          aria-label={isRegister ? "注册账号" : "账号登录"}
          defaultChecked
        />
        <div className="tab-content bg-base-100 p-10 mt-10">
          <form
            className="fieldset"
            action={isRegister ? handleRegister : handleLogin}
          >
            <fieldset className="fieldset rounded-box w-xs p-4">
              <label className="label">用户名</label>
              <input
                type="text"
                name="username"
                className="input validator"
                placeholder="用户名"
                minLength={5}
                maxLength={16}
                pattern="[a-zA-Z0-9@\-]{5,16}$"
                required
                title="请输入5-16位用户名"
              />
              <p className="hidden validator-hint ">请输入用户名</p>

              <label className="label">密码</label>
              <input
                type="password"
                name="password"
                className="input validator"
                placeholder="密码"
                minLength={6}
                maxLength={30}
                pattern="[^\s.]{6,30}$"
                required
                title="请输入6-30位密码"
              />
              <p className="hidden validator-hint ">请输入密码</p>

              {showConfirmPassword && (
                <>
                  <label className="label">确认密码</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    className="input validator"
                    placeholder="确认密码"
                    minLength={6}
                    maxLength={30}
                    pattern="[^\s.]{6,30}$"
                    required
                    title="请输入6-30位密码"
                  />
                  <p className="hidden validator-hint ">请确认密码</p>
                </>
              )}
              <button type="submit" className="btn w-full mt-16">
                {isRegister ? "注册" : "登录"}
              </button>
            </fieldset>
          </form>
        </div>
      </>
    );
  };

  const renderLoginForm = () => {
    return (
      <div>
        <div className="tabs tabs-border">
          {renderAccountLoginForm({
            showConfirmPassword: false,
            isRegister: false,
          })}

          <input
            type="radio"
            name="my_tabs_2"
            className="tab"
            aria-label="手机登录"
          />
          <div className="tab-content bg-base-100 p-10 mt-10">
            <form className="fieldset" action={handleLoginPhone}>
              <fieldset className="fieldset rounded-box w-xs p-4">
                <label className="label">手机号</label>
                <label className="input validator">
                  +86
                  <input
                    type="text"
                    name="phone"
                    placeholder="手机号"
                    pattern="1[3-9][0-9]{9}$"
                    required
                    title="请输入11位手机号"
                  />
                </label>
                <p className="hidden validator-hint ">请输入手机号</p>
                <label className="label">验证码</label>
                <div className="join validator">
                  <input
                    type="text"
                    name="code"
                    className="input join-item"
                    placeholder="验证码"
                    pattern="[0-9]{4}$"
                    minLength={4}
                    maxLength={4}
                    required
                    title="请输入4位验证码"
                  />
                  <button className="btn join-item">获取验证码</button>
                </div>
                <p className="hidden validator-hint ">请输入4位验证码</p>
                <button type="submit" className="btn w-full mt-16">
                  登录/注册
                </button>
              </fieldset>
            </form>
          </div>
        </div>

        <div className="flex justify-end text-sm text-base-content/80 mt-4">
          <button
            className="text-primary cursor-pointer px-1"
            onClick={() => setIsLogin(false)}
          >
            去注册
          </button>
        </div>
      </div>
    );
  };

  const renderRegisterForm = () => {
    return (
      <div>
        <div className="tabs tabs-border">
          {renderAccountLoginForm({
            showConfirmPassword: true,
            isRegister: true,
          })}
        </div>
        <div className="flex justify-end text-sm text-base-content/80 mt-4">
          <button
            className="text-primary cursor-pointer px-1"
            onClick={() => setIsLogin(true)}
          >
            去登录
          </button>
        </div>
      </div>
    );
  };

  const renderForm = () => {
    return isLogin ? renderLoginForm() : renderRegisterForm();
  };

  return (
    <div className="w-full h-screen bg-base-200 flex items-center justify-center">
      <div className="flex w-800 h-600 bg-base-100 rounded-sm shadow-lg">
        <div className="flex-1/2">
          <img
            src={loginBg}
            alt="login"
            className="w-full h-full object-cover rounded-tl-sm rounded-bl-sm"
          />
        </div>
        <div className="flex-1/2 p-16">
          <div>{renderForm()}</div>
          <div className="divider">其它登录方式</div>
          <button className="btn btn-outline w-full mt-16">
            <img src={githubIcon} alt="github" className="size-20" />
            <span>GitHub</span>
          </button>
        </div>
      </div>
    </div>
  );
}
