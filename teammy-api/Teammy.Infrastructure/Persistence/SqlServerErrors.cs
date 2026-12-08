using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Infrastructure.Persistence;

/// <summary>Dữ liệu vi phạm khóa hoặc index duy nhất. <see cref="Violates"/> cho biết khóa nào.</summary>
public sealed class DuplicateKeyException(Exception innerException)
    : ConflictException("Dữ liệu này đã tồn tại.", innerException)
{
    // SQL Server chỉ ghi tên ràng buộc bị vi phạm trong nội dung thông báo lỗi.
    public bool Violates(string constraintName)
        => InnerException?.InnerException?.Message.Contains(constraintName, StringComparison.OrdinalIgnoreCase) == true;
}

internal static class SqlServerErrors
{
    private const int DuplicateKeyInUniqueIndex = 2601;
    private const int UniqueConstraintViolation = 2627;

    // Trigger nghiệp vụ trả mã lỗi 51001-51999 kèm thông báo dành cho người dùng.
    private const int FirstTriggerError = 51001;
    private const int LastTriggerError = 51999;

    /// <summary>Chuyển lỗi database đã lường trước thành lỗi ứng dụng; trường hợp khác trả về null.</summary>
    public static ConflictException? Translate(DbUpdateException exception)
        => exception.InnerException switch
        {
            SqlException { Number: DuplicateKeyInUniqueIndex } sql
                when sql.Message.Contains($"'{AppDbContext.StudentCodeIndex}'", StringComparison.OrdinalIgnoreCase)
                => new StudentCodeConflictException(exception),
            SqlException { Number: DuplicateKeyInUniqueIndex or UniqueConstraintViolation }
                => new DuplicateKeyException(exception),
            SqlException { Number: 547 } sql when sql.Message.Contains("\"fk_meeting_bookings_active_availability\"", StringComparison.OrdinalIgnoreCase)
                => new ConflictException("Giờ rảnh hoặc lịch hẹn đã thay đổi. Vui lòng tải lại lịch.", exception),
            SqlException { Number: 547 } sql when sql.Message.Contains("\"tasks_backlog_item_id_fkey\"", StringComparison.OrdinalIgnoreCase)
                => new ConflictException("Liên kết giữa công việc và hạng mục backlog đã thay đổi. Vui lòng tải lại.", exception),
            SqlException { Number: 547 } sql when sql.Message.Contains("\"tasks_column_id_fkey\"", StringComparison.OrdinalIgnoreCase)
                => new ConflictException("Cột hoặc công việc đã thay đổi. Vui lòng tải lại bảng.", exception),
            SqlException { Number: >= FirstTriggerError and <= LastTriggerError } sql
                => new ConflictException(sql.Message, exception),
            _ => null
        };
}
