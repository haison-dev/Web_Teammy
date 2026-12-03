namespace Teammy.Application.Common.Interfaces;

public interface IPermissionRepository
{
    /// <summary>Khóa quyền đã lưu cho vai trò (có bộ nhớ đệm). Chưa tính các quyền khóa của admin.</summary>
    Task<IReadOnlySet<string>> GetGrantedKeysAsync(string roleName, CancellationToken ct);

    /// <summary>Thay toàn bộ quyền của vai trò và xóa bộ nhớ đệm.</summary>
    Task ReplaceGrantedKeysAsync(string roleName, IReadOnlyCollection<string> keys, CancellationToken ct);

    /// <summary>Khóa của các quyền đã bị bỏ khỏi danh mục, nên không được lưu thêm.</summary>
    Task<IReadOnlySet<string>> GetDeprecatedKeysAsync(CancellationToken ct);
}
