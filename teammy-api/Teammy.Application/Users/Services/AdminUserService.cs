using System.Net.Mail;
using Teammy.Application.Auth.Dtos;
using Teammy.Application.Auth.Services;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Users.Dtos;
using Teammy.Domain.Authorization;

namespace Teammy.Application.Users.Services;

public sealed class AdminUserService(
    IUserReadOnlyQueries users,
    IUserWriteRepository repository,
    IRoleReadOnlyQueries roles,
    IPositionReadOnlyQueries positions,
    IGroupReadOnlyQueries groups,
    IGroupRepository groupRepository,
    IStudentSemesterReadOnlyQueries studentSemesterQueries,
    IUserRepository accounts,
    IAccountSessionNotifier sessions,
    IAccountAuditService audit,
    ITemporaryPasswordService temporaryPasswords,
    IUnitOfWork unitOfWork,
    IPermissionService permissions) : IAdminUserService
{
    public Task<IReadOnlyList<AdminUserListItemDto>> ListAsync(CancellationToken ct)
        => users.GetAllForAdminAsync(ct);

    public async Task<AdminUserDetailDto> GetAsync(Guid userId, CancellationToken ct)
        => await users.GetAdminDetailAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");

    public async Task<(AdminUserDetailDto User, CredentialDownload Password)> CreateAsync(AdminCreateUserRequest request, Guid actorId, CancellationToken ct)
    {
        if (!await permissions.IsAdminAsync(actorId, ct))
            throw new ForbiddenException("Chỉ quản trị viên được tạo tài khoản cán bộ.");
        EnsureRequired(request.Email, "Email");
        EnsureRequired(request.DisplayName, "DisplayName");
        EnsureRequired(request.Role, "Role");
        if (string.Equals(request.Role, "student", StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Tài khoản sinh viên được cấp qua danh sách sinh viên của học kỳ.");

        if (await repository.EmailExistsAnyAsync(request.Email, ct))
            throw new ConflictException("Email đã tồn tại.");

        if (!string.IsNullOrWhiteSpace(request.StudentCode)
            && await repository.StudentCodeExistsAnyAsync(request.StudentCode, ct))
            throw new ConflictException("Mã sinh viên (StudentCode) đã tồn tại.");

        var roleId = await ResolveRoleIdAsync(request.Role, ct);
        EnsureValidGpa(request.Gpa);

        Guid? desiredPositionId = null;
        if (!string.IsNullOrWhiteSpace(request.Position))
        {
            if (!request.MajorId.HasValue)
                throw new BadRequestException("Khi có Position thì bắt buộc có MajorId.");

            desiredPositionId = await positions.FindPositionIdByNameAsync(request.MajorId.Value, request.Position, ct)
                ?? throw new BadRequestException("Không tìm thấy vị trí trong chuyên ngành đã chọn.");
        }

        var password = temporaryPasswords.Issue();
        var file = new CredentialDownload("mat-khau-tam.xlsx",
            temporaryPasswords.Export([new TemporaryPasswordRow(request.Email, request.DisplayName, request.StudentCode, password)]));

        var userId = await unitOfWork.ExecuteAsync(async () =>
        {
            var createdId = await repository.CreateUserAsync(
                request.Email,
                request.DisplayName,
                request.StudentCode,
                request.Gender,
                request.MajorId,
                request.Gpa,
                desiredPositionId,
                password.Credential,
                ct);

            await repository.SetSingleRoleAsync(createdId, roleId, ct);
            return createdId;
        }, ct);

        var user = await GetAsync(userId, ct);
        await audit.RecordAsync(actorId, "ACCOUNT_TEMP_PASSWORD_ISSUED", "Đã tạo tài khoản và cấp mật khẩu tạm.", ct, userId);
        return (user, file);
    }

    public async Task UpdateAsync(Guid userId, AdminUpdateUserRequest request, Guid actorId, CancellationToken ct)
    {
        await permissions.EnsureCanActOnAccountAsync(actorId, userId, ct);
        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var email = request.Email.Trim();
            if (!MailAddress.TryCreate(email, out _))
                throw new BadRequestException("Email sai định dạng.");

            var current = await GetAsync(userId, ct);
            if (!string.Equals(current.Email, email, StringComparison.OrdinalIgnoreCase)
                && await repository.EmailExistsAnyAsync(email, ct))
                throw new ConflictException("Email đã tồn tại.");
        }

        EnsureRequired(request.DisplayName, "DisplayName");
        EnsureRequired(request.Role, "Role");

        if (!string.IsNullOrWhiteSpace(request.StudentCode))
        {
            var owner = await users.GetByStudentCodeAsync(request.StudentCode, ct);
            if (owner is not null && owner.UserId != userId)
                throw new ConflictException("Mã sinh viên (StudentCode) đã tồn tại.");
        }

        var roleId = await ResolveRoleIdAsync(request.Role, ct);
        EnsureValidGpa(request.Gpa);
        var revokeSessions = await unitOfWork.ExecuteAsync(async () =>
        {
            if (!await groupRepository.LockMembershipUserAsync(userId, ct))
                throw new NotFoundException("Không tìm thấy người dùng.");

            var current = await GetAsync(userId, ct);
            var roleChanged = !string.Equals(current.Role, request.Role, StringComparison.OrdinalIgnoreCase);
            if (roleChanged)
            {
                await permissions.EnsureAsync(actorId, Permissions.Users.AssignRole, ct);
                if (actorId == userId)
                    throw new ForbiddenException("Bạn không thể tự đổi vai trò của chính mình.");
            }

            if (string.Equals(current.Role, RoleNames.Admin, StringComparison.OrdinalIgnoreCase) && (roleChanged || !request.IsActive))
                await EnsureNotLastAdminAsync(ct);

            if (string.Equals(request.Role, "student", StringComparison.OrdinalIgnoreCase)
                && (roleChanged || (request.SemesterId.HasValue && request.SemesterId != current.Semester?.SemesterId)))
                throw new BadRequestException("Điều phối viên thêm sinh viên vào học kỳ bằng danh sách đủ điều kiện.");

            if (string.Equals(current.Role, "student", StringComparison.OrdinalIgnoreCase) && request.MajorId != current.MajorId
                && await studentSemesterQueries.GetCurrentSemesterIdAsync(userId, ct) is Guid currentSemesterId
                && (await groups.CheckUserGroupAsync(userId, currentSemesterId, includePending: false, ct)).HasGroup)
            {
                throw new ConflictException("Không thể đổi chuyên ngành khi sinh viên đang tham gia nhóm trong học kỳ hiện tại.");
            }

            await repository.UpdateUserAsync(
                userId,
                request.Email,
                request.DisplayName,
                request.StudentCode,
                request.Gender,
                request.MajorId,
                request.Gpa,
                request.IsActive,
                request.PortfolioUrl,
                ct);

            if (roleChanged)
                await repository.SetSingleRoleAsync(userId, roleId, ct);
            if (roleChanged || current.IsActive != request.IsActive)
                return await accounts.RevokeSessionsAsync(userId, ct);

            return false;
        }, ct);

        if (revokeSessions)
            sessions.Disconnect(userId);
    }

    /// <summary>Vô hiệu hóa tài khoản; vẫn giữ lịch sử của người dùng.</summary>
    public async Task DeleteAsync(Guid userId, Guid actorId, CancellationToken ct)
    {
        await permissions.EnsureCanActOnAccountAsync(actorId, userId, ct);
        await unitOfWork.ExecuteAsync(async () =>
        {
            if (string.Equals(await roles.GetUserRoleNameAsync(userId, ct), RoleNames.Admin, StringComparison.OrdinalIgnoreCase))
                await EnsureNotLastAdminAsync(ct);
            await repository.DeleteUserAsync(userId, ct);
            await accounts.RevokeSessionsAsync(userId, ct);
        }, ct);
        sessions.Disconnect(userId);
    }

    public Task<IReadOnlyList<string>> ListRolesAsync(CancellationToken ct)
        => roles.GetAllRoleNamesAsync(ct);

    public async Task<IReadOnlyList<AdminMajorStatsDto>> GetMajorStatsAsync(Guid? semesterId, CancellationToken ct)
    {
        var targetSemesterId = semesterId
            ?? await groups.GetActiveSemesterIdAsync(ct)
            ?? throw new ConflictException("Hiện không có học kỳ đang hoạt động.");

        return await users.GetMajorStatsAsync(targetSemesterId, ct);
    }

    // Luôn phải còn ít nhất một quản trị viên đang hoạt động để cấu hình hệ thống.
    private async Task EnsureNotLastAdminAsync(CancellationToken ct)
    {
        if (await roles.CountActiveUsersInRoleAsync(RoleNames.Admin, ct) <= 1)
            throw new ConflictException("Không thể bỏ quản trị viên cuối cùng của hệ thống.");
    }

    private static void EnsureRequired(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new BadRequestException($"Vui lòng nhập {field}.");
    }

    private static void EnsureValidGpa(double? gpa)
    {
        if (gpa is < 0)
            throw new BadRequestException("GPA phải lớn hơn hoặc bằng 0.");
        if (gpa is > 10)
            throw new BadRequestException("GPA phải nhỏ hơn hoặc bằng 10.");
    }

    private async Task<Guid> ResolveRoleIdAsync(string role, CancellationToken ct)
        => await roles.GetRoleIdByNameAsync(role, ct) ?? throw new BadRequestException("Vai trò không hợp lệ.");
}
