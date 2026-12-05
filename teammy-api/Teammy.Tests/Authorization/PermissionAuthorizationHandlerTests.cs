using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Teammy.Api.Auth;
using Teammy.Domain.Authorization;

namespace Teammy.Tests.Authorization;

public sealed class PermissionAuthorizationHandlerTests
{
    private static readonly FakePermissionService Grants = new(new Dictionary<string, string[]>
    {
        [RoleNames.Moderator] = [Permissions.Groups.Monitor],
        [RoleNames.Admin] = [Permissions.Business.View],
        [RoleNames.Student] = [],
    });

    private static async Task<bool> AuthorizeAsync(string[] roles, params string[] keys)
    {
        var identity = new ClaimsIdentity(roles.Select(role => new Claim(ClaimTypes.Role, role)), roles.Length > 0 ? "test" : null);
        var requirement = new PermissionRequirement(keys);
        var context = new AuthorizationHandlerContext([requirement], new ClaimsPrincipal(identity), null);
        await new PermissionAuthorizationHandler(Grants).HandleAsync(context);
        return context.HasSucceeded;
    }

    [Fact]
    public async Task Succeeds_WhenRoleHasPermission()
        => Assert.True(await AuthorizeAsync([RoleNames.Moderator], Permissions.Groups.Monitor));

    [Fact]
    public async Task Fails_WhenRoleLacksPermission()
        => Assert.False(await AuthorizeAsync([RoleNames.Student], Permissions.Groups.Monitor));

    [Fact]
    public async Task Succeeds_WhenRoleHasAnyListedPermission()
        => Assert.True(await AuthorizeAsync([RoleNames.Admin], Permissions.Groups.Monitor, Permissions.Business.View));

    [Fact]
    public async Task Fails_WhenUserHasNoRole()
        => Assert.False(await AuthorizeAsync([], Permissions.Groups.Monitor));

    [Fact]
    public async Task PolicyProvider_SplitsPermissionKeys()
    {
        var provider = new PermissionPolicyProvider(Options.Create(new AuthorizationOptions()));
        var policy = await provider.GetPolicyAsync(HasPermissionAttribute.PolicyPrefix + "groups.monitor|business.view");

        var requirement = Assert.Single(policy!.Requirements.OfType<PermissionRequirement>());
        Assert.Equal(["groups.monitor", "business.view"], requirement.Keys);
    }

    [Fact]
    public void HasPermission_RequiresAtLeastOneKey()
        => Assert.Throws<ArgumentException>(() => new HasPermissionAttribute());
}
