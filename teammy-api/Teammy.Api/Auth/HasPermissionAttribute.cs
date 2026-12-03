using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Teammy.Application.Authorization.Services;

namespace Teammy.Api.Auth;

/// <summary>
/// Yêu cầu đăng nhập và vai trò hiện tại có ít nhất một trong các quyền đã nêu.
/// Thay cho <c>[Authorize(Roles = "...")]</c>; admin cấu hình quyền của từng vai trò.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
public sealed class HasPermissionAttribute : AuthorizeAttribute
{
    public const string PolicyPrefix = "perm:";

    public HasPermissionAttribute(params string[] keys)
    {
        if (keys.Length == 0)
            throw new ArgumentException("Phải khai báo ít nhất một quyền.", nameof(keys));
        Policy = PolicyPrefix + string.Join('|', keys);
    }
}

public sealed class PermissionRequirement(IReadOnlyList<string> keys) : IAuthorizationRequirement
{
    public IReadOnlyList<string> Keys { get; } = keys;
}

public sealed class PermissionPolicyProvider(IOptions<AuthorizationOptions> options) : DefaultAuthorizationPolicyProvider(options)
{
    public override Task<AuthorizationPolicy?> GetPolicyAsync(string policyName)
    {
        if (!policyName.StartsWith(HasPermissionAttribute.PolicyPrefix, StringComparison.Ordinal))
            return base.GetPolicyAsync(policyName);

        var keys = policyName[HasPermissionAttribute.PolicyPrefix.Length..].Split('|');
        var policy = new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .AddRequirements(new PermissionRequirement(keys))
            .Build();
        return Task.FromResult<AuthorizationPolicy?>(policy);
    }
}

public sealed class PermissionAuthorizationHandler(IPermissionService permissions) : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        // Quyền không nằm trong token: tra theo vai trò để thay đổi của admin có hiệu lực ngay.
        foreach (var role in context.User.FindAll(ClaimTypes.Role).Select(c => c.Value))
        {
            foreach (var key in requirement.Keys)
            {
                if (await permissions.HasRoleAsync(role, key, CancellationToken.None))
                {
                    context.Succeed(requirement);
                    return;
                }
            }
        }
    }
}
