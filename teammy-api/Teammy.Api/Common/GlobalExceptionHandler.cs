using Microsoft.AspNetCore.Diagnostics;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Common;

/// <summary>Nơi duy nhất chuyển exception thành phản hồi API.</summary>
public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, RuntimeApiErrors errors) : IExceptionHandler
{
    private const string UnexpectedError = "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.";

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        // Client đã ngắt kết nối: không còn ai nhận phản hồi và server không bị lỗi.
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
            return true;

        var (statusCode, message) = exception switch
        {
            BadRequestException => (StatusCodes.Status400BadRequest, exception.Message),
            UnauthenticatedException => (StatusCodes.Status401Unauthorized, exception.Message),
            ForbiddenException => (StatusCodes.Status403Forbidden, exception.Message),
            NotFoundException => (StatusCodes.Status404NotFound, exception.Message),
            ConflictException => (StatusCodes.Status409Conflict, exception.Message),
            // ExecuteUpdateAsync (kích hoạt học kỳ, xóa chuyên ngành) trả trực tiếp lỗi từ trigger.
            Microsoft.Data.SqlClient.SqlException { Number: 51011 } => (StatusCodes.Status409Conflict,
                "Thao tác xung đột với chuyên ngành của thành viên trong học kỳ đang hoạt động."),
            // Yêu cầu không đọc được hoặc quá lớn do chính server phát hiện.
            BadHttpRequestException bad => (bad.StatusCode, "Không đọc được yêu cầu gửi lên."),
            _ => (StatusCodes.Status500InternalServerError, UnexpectedError)
        };

        if (statusCode >= StatusCodes.Status500InternalServerError)
        {
            errors.Increment();
            logger.LogError(exception, "Lỗi chưa được xử lý tại {Method} {Path}", context.Request.Method, context.Request.Path);
        }

        await context.Response.WriteFailureAsync(statusCode, message, ct);
        return true;
    }
}
