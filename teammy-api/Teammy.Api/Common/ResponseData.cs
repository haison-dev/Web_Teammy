using System.Text.Json.Serialization;

namespace Teammy.Api.Common;

/// <summary>Cấu trúc JSON duy nhất mà mọi API trả về.</summary>
public sealed class ResponseData<T>
{
    /// <summary>1: thành công; 0: yêu cầu bị từ chối hoặc vi phạm nghiệp vụ; -1: lỗi hệ thống.</summary>
    public int Result { get; init; }

    /// <summary>Dữ liệu chính. Null khi không có gì để trả về hoặc yêu cầu thất bại.</summary>
    public T? Data { get; init; }

    /// <summary>Dữ liệu phụ, dùng cho API trả về hai tập dữ liệu.</summary>
    public object? Data2nd { get; init; }

    public ResponseError Error { get; init; } = ResponseError.None;
}

/// <summary>Code trùng với mã HTTP. Message để trống khi thành công.</summary>
public sealed record ResponseError(int Code, string Message,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Reason = null)
{
    public static ResponseError None { get; } = new(StatusCodes.Status200OK, string.Empty);
}

public static class ResponseData
{
    public const int Succeeded = 1;
    public const int Rejected = 0;
    public const int SystemError = -1;

    public static ResponseData<T> Success<T>(T? data, object? data2nd = null)
        => new() { Result = Succeeded, Data = data, Data2nd = data2nd };

    public static ResponseData<object> Failure(int statusCode, string message, string? reason = null)
        => new()
        {
            Result = statusCode >= StatusCodes.Status500InternalServerError ? SystemError : Rejected,
            Error = new ResponseError(statusCode, message, reason)
        };

    public static Task WriteFailureAsync(this HttpResponse response, int statusCode, string message, CancellationToken ct = default)
    {
        response.StatusCode = statusCode;
        return response.WriteAsJsonAsync(Failure(statusCode, message), ct);
    }
}
