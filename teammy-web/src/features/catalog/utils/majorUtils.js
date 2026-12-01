const DEFAULT_MAJOR_NAME = "software engineering";

/** Chuyên ngành được chọn sẵn trên các màn quản lý danh mục. */
export const findDefaultMajor = (majors) =>
  majors.find(
    (major) => String(major.majorName ?? major.name ?? "").trim().toLowerCase() === DEFAULT_MAJOR_NAME,
  );

export const putDefaultMajorFirst = (majors) => {
  const preferred = findDefaultMajor(majors);
  return preferred ? [preferred, ...majors.filter((major) => major !== preferred)] : majors;
};
