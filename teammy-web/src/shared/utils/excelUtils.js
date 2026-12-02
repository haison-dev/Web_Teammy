import * as XLSX from "xlsx";

/** Đọc sheet đầu tiên của tệp Excel thành mảng object (tên cột là khóa). */
export const readFirstSheet = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        resolve(XLSX.utils.sheet_to_json(sheet, { defval: "" }));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });

/** Tạo và tải tệp Excel từ mảng object, dùng khi không tải được tệp mẫu từ API. */
export const writeSheet = (rows, fileName, sheetName = "Template") => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), sheetName);
  XLSX.writeFile(workbook, fileName);
};
