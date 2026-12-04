namespace Teammy.Application.Common.Interfaces;

/// <summary>Nơi lưu nội dung tệp tải lên. Khóa trả về do bộ lưu trữ tự sinh, không chứa tên tệp gốc.</summary>
public interface IFileStorage
{
    Task<string> SaveAsync(Stream content, string extension, CancellationToken ct);
    Task<Stream?> OpenReadAsync(string key, CancellationToken ct);
    Task DeleteAsync(string key, CancellationToken ct);
}
