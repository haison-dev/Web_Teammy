using Teammy.Application.Common.Exceptions;

namespace Teammy.Application.Common.Utils;

/// <summary>Quy tắc chung cho tệp người dùng tải lên (tệp công việc, bài nộp cho mentor).</summary>
public static class UploadRules
{
    public const long MaxFileSize = 10 * 1024 * 1024;
    public const int MaxFilesPerSubmission = 5;

    // Chỉ nhận tài liệu, ảnh và tệp nén thường dùng trong đồ án; không nhận tệp chạy được.
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".md", ".csv",
        ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".zip", ".rar", ".7z", ".json", ".sql"
    };

    /// <summary>Kiểm tra tên, dung lượng, loại tệp; trả tên tệp đã chuẩn hóa và phần mở rộng.</summary>
    public static (string FileName, string Extension) Validate(string? fileName, long length)
    {
        var name = Path.GetFileName(fileName ?? "").Trim();
        if (name.Length == 0 || name.Length > 255)
            throw new BadRequestException("Tên tệp không hợp lệ.");
        if (length <= 0)
            throw new BadRequestException("Tệp rỗng.");
        if (length > MaxFileSize)
            throw new BadRequestException("Tệp vượt quá 10 MB.");
        var extension = Path.GetExtension(name);
        if (!AllowedExtensions.Contains(extension))
            throw new BadRequestException("Không hỗ trợ loại tệp này.");
        return (name, extension);
    }
}
