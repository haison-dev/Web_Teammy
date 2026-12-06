import { useEffect } from "react";

const APP_NAME = "Teammy";

/** Đặt tiêu đề tab trình duyệt dạng "<title> · Teammy"; không có title thì chỉ hiện "Teammy". Rời khỏi nơi gọi thì trả lại "Teammy". */
export const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
  useEffect(() => () => {
    document.title = APP_NAME;
  }, []);
};
