import { httpClient } from "@/shared/api/httpClient";

export const authApi = {
  login: ({ email, password }) =>
    httpClient.post("/auth/login", { email, password }, { skipAuthRedirect: true }),
  getMe: () => httpClient.get("/auth/me"),
};
