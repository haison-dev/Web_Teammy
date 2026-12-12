using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Teammy.Tests.Architecture;

/// <summary>Kiểm tra quy chuẩn hub SignalR (QUY_CHUAN_BACKEND §6: hub theo cùng quy tắc controller).</summary>
public sealed class HubConventionTests
{
    // Nợ kỹ thuật: hub chưa đúng quy chuẩn (ghi "Tên hub: lý do"). Chỉ được co lại.
    private static readonly IReadOnlySet<string> KnownViolations = new HashSet<string>();

    [Fact]
    public void B6_LietKeDuocHub()
        => Assert.NotEmpty(Hubs());

    // Lưu ý: việc kiểm quyền trước AddToGroupAsync không kiểm được bằng reflection, vẫn do reviewer kiểm.
    [Fact]
    public void B6_MoiHub_DungQuyChuan()
    {
        var violations = new List<string>();
        foreach (var hub in Hubs())
        {
            if (!hub.IsSealed)
                violations.Add($"{hub.Name}: chưa khai báo sealed");

            if (hub.GetCustomAttributes(typeof(IAuthorizeData), inherit: false).Length == 0)
                violations.Add($"{hub.Name}: class chưa tự khai báo [Authorize]");

            if (hub.GetCustomAttributes(typeof(IAllowAnonymous), inherit: true).Length > 0)
                violations.Add($"{hub.Name}: không được dùng [AllowAnonymous]");

            foreach (var ctor in hub.GetConstructors())
                foreach (var p in ctor.GetParameters())
                    if (!p.ParameterType.IsInterface)
                        violations.Add($"{hub.Name}: tham số '{p.Name}' kiểu {p.ParameterType.Name} không phải interface");
        }

        ArchitectureHelper.AssertNoNewViolations("B6 §6: hub SignalR", violations, KnownViolations);
    }

    private static IEnumerable<Type> Hubs()
        => ArchitectureHelper.ApiAssembly.GetTypes()
            .Where(t => t is { IsClass: true, IsAbstract: false } && IsHub(t))
            .OrderBy(t => t.Name, StringComparer.Ordinal);

    private static bool IsHub(Type type)
    {
        for (var t = type.BaseType; t is not null; t = t.BaseType)
            if (t == typeof(Hub) || (t.IsGenericType && t.GetGenericTypeDefinition() == typeof(Hub<>)))
                return true;
        return false;
    }
}
