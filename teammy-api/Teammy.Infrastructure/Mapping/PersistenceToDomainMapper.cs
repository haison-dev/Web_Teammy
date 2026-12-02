using Teammy.Infrastructure.Persistence.Models;
using DomainUser = Teammy.Domain.Users.User;

namespace Teammy.Infrastructure.Mapping;

internal static class PersistenceToDomainMapper
{
    public static DomainUser ToDomainUser(User u, string roleName) =>
        new(
            id: u.UserId,
            email: u.Email!,
            displayName: u.DisplayName!,
            avatarUrl: u.AvatarUrl,
            emailVerified: u.EmailVerified,
            skillsCompleted: u.SkillsCompleted,
            isActive: u.IsActive,
            roleName: roleName
        );
}
