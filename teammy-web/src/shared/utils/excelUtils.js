import * as XLSX from "xlsx";

/** Đọc đúng trang tính mà API dùng khi nhập tệp. */
export const readNamedSheet = async (file, name) => {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const key = workbook.SheetNames.find((item) => item.toLowerCase() === name.toLowerCase());
  return key ? XLSX.utils.sheet_to_json(workbook.Sheets[key], { defval: "" }) : null;
};

/** Tạo và tải tệp Excel từ mảng object, dùng khi không tải được tệp mẫu từ API. */
export const writeSheet = (rows, fileName, sheetName = "Template") => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), sheetName);
  XLSX.writeFile(workbook, fileName);
};
