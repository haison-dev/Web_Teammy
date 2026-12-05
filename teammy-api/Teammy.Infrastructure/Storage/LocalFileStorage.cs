using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Storage;

/// <summary>
/// Lưu tệp trên đĩa của máy chủ API, trong thư mục Storage:UploadRoot (mặc định App_Data/uploads cạnh ứng dụng).
/// Chạy nhiều bản API thì cần thư mục dùng chung hoặc chuyển sang dịch vụ lưu trữ khác cài cùng IFileStorage.
/// </summary>
public sealed class LocalFileStorage(IConfiguration configuration, IHostEnvironment environment) : IFileStorage
{
    private readonly string root = Path.GetFullPath(configuration["Storage:UploadRoot"] is { Length: > 0 } configured
        ? Path.Combine(environment.ContentRootPath, configured)
        : Path.Combine(environment.ContentRootPath, "App_Data", "uploads"));

    public async Task<string> SaveAsync(Stream content, string extension, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var key = $"{now:yyyy}/{now:MM}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var path = Resolve(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var file = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await content.CopyToAsync(file, ct);
        return key;
    }

    public Task<Stream?> OpenReadAsync(string key, CancellationToken ct)
    {
        var path = Resolve(key);
        return Task.FromResult<Stream?>(File.Exists(path)
            ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true)
            : null);
    }

    public Task DeleteAsync(string key, CancellationToken ct)
    {
        var path = Resolve(key);
        if (File.Exists(path))
            File.Delete(path);
        return Task.CompletedTask;
    }

    // Khóa do SaveAsync sinh; vẫn chặn đường dẫn thoát khỏi thư mục gốc phòng dữ liệu bị sửa tay.
    private string Resolve(string key)
    {
        var path = Path.GetFullPath(Path.Combine(root, key));
        if (!path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Khóa lưu trữ tệp không hợp lệ.");
        return path;
    }
}
