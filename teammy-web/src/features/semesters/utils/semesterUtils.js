/** Nhãn học kỳ từ chuỗi hoặc object (season + year, hoặc mã học kỳ). Không xác định được thì trả "". */
export const formatSemesterValue = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const season = value.season || value.term || value.name || value.semesterName;
    const year = value.year || value.academicYear;
    if (season && year) return `${season} ${year}`;
    return season || year || value.semesterCode || value.code || value.semesterId || value.id || "";
  }
  return String(value);
};

/** Lấy mảng từ nhiều dạng phản hồi (mảng, { data }, { items }). */
export const toOptionArray = (payload) =>
  Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : payload?.items || [];

/** Bỏ trùng lựa chọn bộ lọc theo id. */
export const uniqueOptions = (items) => [...new Map(items.map((item) => [String(item.id), item])).values()];

export const DEFAULT_GROUP_SIZE = { min: 3, max: 5 };
