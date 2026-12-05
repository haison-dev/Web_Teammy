// Mức xử lý gợi ý khi tài khoản tái phạm (đã chốt 2026-12-04): lần 1 cảnh cáo, lần 2 khóa 3 ngày, lần 3 khóa 7 ngày;
// từ lần 4 để moderator tự quyết định. Moderator luôn đổi được mức khác trong hộp thoại xử lý.

/**
 * @param priorSanctions số lần tài khoản đã bị cảnh cáo hoặc khóa trước đó.
 * @returns { resolution, days, note } hoặc chỉ { note } khi không gợi ý.
 */
export const suggestSanction = (priorSanctions) => {
  if (priorSanctions === 0) return { resolution: "warned", days: "3", note: "Vi phạm lần đầu: gợi ý cảnh cáo." };
  if (priorSanctions === 1) return { resolution: "locked", days: "3", note: "Vi phạm lần thứ 2: gợi ý khóa 3 ngày." };
  if (priorSanctions === 2) return { resolution: "locked", days: "7", note: "Vi phạm lần thứ 3: gợi ý khóa 7 ngày." };
  return { note: `Tài khoản đã bị xử lý ${priorSanctions} lần: bạn tự chọn mức xử lý.` };
};
