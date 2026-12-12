using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;

namespace Teammy.Tests.Architecture;

/// <summary>Công cụ dùng chung cho các test kiểm tra quy chuẩn kiến trúc bằng reflection.</summary>
internal static class ArchitectureHelper
{
    public static readonly Assembly ApiAssembly = typeof(BaseApiController).Assembly;
    public static readonly Assembly ApplicationAssembly = typeof(Teammy.Application.DependencyInjection).Assembly;
    public static readonly Assembly DomainAssembly = typeof(Teammy.Domain.Authorization.Permissions).Assembly;

    /// <summary>Mọi controller cụ thể (không abstract) trong Teammy.Api.</summary>
    public static IEnumerable<Type> Controllers()
        => ApiAssembly.GetTypes()
            .Where(t => t is { IsClass: true, IsAbstract: false } && typeof(ControllerBase).IsAssignableFrom(t))
            .OrderBy(t => t.Name, StringComparer.Ordinal);

    /// <summary>Action public khai báo trên controller (hoặc lớp cha ngoài ControllerBase/BaseApiController), bỏ [NonAction].</summary>
    public static IEnumerable<MethodInfo> Actions(Type controller)
        => controller.GetMethods(BindingFlags.Public | BindingFlags.Instance)
            .Where(m => !m.IsSpecialName
                && m.DeclaringType != typeof(object)
                && m.DeclaringType != typeof(ControllerBase)
                && m.DeclaringType != typeof(BaseApiController)
                && !m.IsDefined(typeof(NonActionAttribute), inherit: true))
            .OrderBy(m => m.Name, StringComparer.Ordinal);

    public static string Key(Type controller, MethodInfo action) => $"{controller.Name}.{action.Name}";

    /// <summary>Quyền ghi trên chính action hoặc chính class controller (không tính BaseApiController).</summary>
    public static bool HasExplicitAuth(Type controller, MethodInfo action)
        => IsDefined<IAuthorizeData>(action) || IsDefined<IAllowAnonymous>(action)
            || IsDefined<IAuthorizeData>(controller) || IsDefined<IAllowAnonymous>(controller);

    public static bool IsAnonymous(Type controller, MethodInfo action)
        => IsDefined<IAllowAnonymous>(action) || IsDefined<IAllowAnonymous>(controller);

    public static bool IsDefined<T>(MemberInfo member)
        => member.GetCustomAttributes(typeof(T), inherit: true).Length > 0;

    /// <summary>
    /// So khớp vi phạm tìm được với danh sách nợ kỹ thuật: vi phạm mới làm test đỏ,
    /// mục nợ không còn vi phạm cũng làm test đỏ để danh sách chỉ co lại.
    /// </summary>
    public static void AssertNoNewViolations(string rule, IEnumerable<string> found, IReadOnlySet<string> knownViolations)
    {
        var foundSet = found.ToHashSet(StringComparer.Ordinal);
        var added = foundSet.Except(knownViolations).Order(StringComparer.Ordinal).ToList();
        var fixedAlready = knownViolations.Except(foundSet).Order(StringComparer.Ordinal).ToList();

        var message = new List<string>();
        if (added.Count > 0)
            message.Add($"[{rule}] Vi phạm mới ({added.Count}):{Environment.NewLine}  - {string.Join($"{Environment.NewLine}  - ", added)}");
        if (fixedAlready.Count > 0)
            message.Add($"[{rule}] Đã hết vi phạm, hãy xóa khỏi KnownViolations ({fixedAlready.Count}):{Environment.NewLine}  - {string.Join($"{Environment.NewLine}  - ", fixedAlready)}");

        Assert.True(message.Count == 0, string.Join(Environment.NewLine, message));
    }
}
