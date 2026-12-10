/** Lấy danh sách từ "data": API trả mảng, hoặc trả trang dạng { items, page, pageSize, total }. */
export const toList = (data) => (Array.isArray(data) ? data : (data?.items ?? []));

/** Đưa các phần tử có id chưa nằm trong knownIds lên đầu, giữ nguyên thứ tự trong từng nhóm. */
export const moveNewItemsFirst = (items, knownIds, getId) => {
  if (!knownIds.size) return items;
  const isKnown = (item) => knownIds.has(getId(item));
  return [...items.filter((item) => !isKnown(item)), ...items.filter(isKnown)];
};

/** Gom danh sách theo khóa, giữ thứ tự xuất hiện. */
export const groupBy = (items, keyOf) => {
  const map = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
};
