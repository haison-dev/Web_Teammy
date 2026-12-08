namespace Teammy.Application.Common.Exceptions;

/// <summary>
/// Lỗi nằm trong dự kiến và được hiển thị cho người dùng. Thông báo được trả về client nên không được
/// chứa chi tiết nội bộ. Mọi exception khác được báo là lỗi hệ thống và không kèm nội dung gốc.
/// </summary>
public abstract class AppException(string message, Exception? innerException = null)
    : Exception(message, innerException);

/// <summary>Dữ liệu đầu vào không hợp lệ.</summary>
public sealed class BadRequestException(string message) : AppException(message);

/// <summary>Chưa đăng nhập hoặc thông tin đăng nhập sai.</summary>
public sealed class UnauthenticatedException(string message) : AppException(message);

/// <summary>Đã đăng nhập nhưng không được phép thực hiện.</summary>
public sealed class ForbiddenException(string message) : AppException(message);

/// <summary>Không tìm thấy dữ liệu được yêu cầu.</summary>
public sealed class NotFoundException(string message) : AppException(message);

/// <summary>Yêu cầu mâu thuẫn với trạng thái hiện tại hoặc quy tắc nghiệp vụ.</summary>
public class ConflictException(string message, Exception? innerException = null) : AppException(message, innerException);

public sealed class StudentCodeConflictException(Exception? innerException = null)
    : ConflictException("Mã sinh viên (StudentCode) đã tồn tại.", innerException);

public sealed class OpenGroupPostConflictException(Exception? innerException = null)
    : ConflictException("Nhóm đã có bài tuyển đang mở.", innerException);
