import { httpClient } from "@/shared/api/httpClient";

export const profileApi = {
  getMine: () => httpClient.get("/users/me/profile"),
  getByUserId: (userId) => httpClient.get(`/users/${userId}/profile`),
  updateMine: (payload) => httpClient.put("/users/me/profile", payload),
};
