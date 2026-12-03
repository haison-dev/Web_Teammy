import { todoApi } from "@/features/todos/api/todoApi";
import { toList } from "@/shared/utils/collection";

export const todoKeys = {
  all: () => ["todos"],
};

export const todoQueries = {
  list: () => ({
    queryKey: todoKeys.all(),
    queryFn: async () => toList((await todoApi.list())?.data),
  }),
};
