namespace Teammy.Application.Common.Interfaces;

/// <summary>Số lỗi hệ thống (500) đã xảy ra từ khi tiến trình API khởi động; đếm ở GlobalExceptionHandler.</summary>
public interface IApiErrorCounter
{
    long UnhandledErrors { get; }
}
