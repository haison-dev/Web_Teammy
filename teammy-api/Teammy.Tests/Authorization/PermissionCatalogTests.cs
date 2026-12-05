using Teammy.Domain.Authorization;

namespace Teammy.Tests.Authorization;

/// <summary>Danh mục quyền và bộ quyền mặc định phải nhất quán với các giới hạn an toàn của M3.10.</summary>
public sealed class PermissionCatalogTests
{
    [Fact]
    public void PermissionKeys_AreUnique()
        => Assert.Equal(Permissions.All.Count, Permissions.All.Select(p => p.Key).Distinct().Count());

    [Fact]
    public void DefaultPermissions_ExistInCatalog()
    {
        var known = Permissions.All.Select(p => p.Key).ToHashSet();
        Assert.All(Permissions.Defaults.SelectMany(pair => pair.Value), key => Assert.Contains(key, known));
    }

    [Fact]
    public void AdminOnlyPermissions_AreNotGrantedToOtherRoles()
    {
        var adminOnly = Permissions.All.Where(p => p.AdminOnly).Select(p => p.Key).ToHashSet();
        Assert.All(Permissions.Defaults.Where(pair => pair.Key != RoleNames.Admin),
            pair => Assert.DoesNotContain(pair.Value, adminOnly.Contains));
    }

    [Fact]
    public void AdminDefaults_IncludeEveryLockedPermission()
    {
        var admin = Permissions.Defaults[RoleNames.Admin];
        Assert.All(Permissions.All.Where(p => p.LockedForAdmin), p => Assert.Contains(p.Key, admin));
    }

    [Fact]
    public void OnlyAdmin_HasReadOnlyBusinessViewByDefault()
        => Assert.Equal([RoleNames.Admin],
            Permissions.Defaults.Where(pair => pair.Value.Contains(Permissions.Business.View)).Select(pair => pair.Key));
}
