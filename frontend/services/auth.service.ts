import type { User } from "@/types/user";
import { apiRequest } from "./api-client";

export const authService = {
  register: (input: { name: string; email: string; password: string; timezone?: string }) =>
    apiRequest<{ user: User }>("/auth/register", { method: "POST", body: input }),
  login: (input: { email: string; password: string }) =>
    apiRequest<{ user: User }>("/auth/login", { method: "POST", body: input }),
  logout: () => apiRequest<{ ok: true }>("/auth/logout", { method: "POST" }),
  me: () => apiRequest<{ user: User }>("/auth/me"),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (token: string, password: string) =>
    apiRequest<{ message: string }>("/auth/reset-password", { method: "POST", body: { token, password } }),
};
