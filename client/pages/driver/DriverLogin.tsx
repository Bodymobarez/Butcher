import React from "react";
import { Truck, AlertCircle } from "lucide-react";

export interface DriverLoginProps {
  isRTL: boolean;
  t: {
    driverDashboard: string;
    loginRequired: string;
    username: string;
    password: string;
    login: string;
    loggingIn: string;
  };
  loginForm: { username: string; password: string };
  setLoginForm: React.Dispatch<React.SetStateAction<{ username: string; password: string }>>;
  loginError: string;
  loggingIn: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function DriverLogin({
  isRTL,
  t,
  loginForm,
  setLoginForm,
  loginError,
  loggingIn,
  onSubmit,
}: DriverLoginProps) {
  return (
    <div
      className="min-h-screen bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center p-4"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Truck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{t.driverDashboard}</h1>
          <p className="text-slate-500 mt-2">{t.loginRequired}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {t.username}
            </label>
            <input
              type="text"
              value={loginForm.username}
              onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
              required
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              placeholder="driver1"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {t.password}
            </label>
            <input
              type="password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              required
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              placeholder="••••••••"
            />
          </div>

          {loginError && (
            <div className="flex items-center gap-2 text-red-600 text-sm">
              <AlertCircle className="w-4 h-4" />
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loggingIn ? t.loggingIn : t.login}
          </button>
        </form>
      </div>
    </div>
  );
}
