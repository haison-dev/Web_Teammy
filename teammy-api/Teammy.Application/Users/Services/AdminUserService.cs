using System.Net.Mail;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Users.Services;

public sealed class AdminUserService(
    IUserReadOnlyQueries users,
    IUserWriteRepository repository,
    IRoleReadOnlyQueries roles,
    IPositionReadOnlyQueries positions,
    IGroupReadOnlyQueries groups,
    IStudentSemesterWriteRepository studentSemesters,
    ISemesterReadOnlyQueries semesters,
    IUnitOfWork unitOfWork) : IAdminUserService
{
    public Task<IReadOnlyList<AdminUserListItemDto>> ListAsync(CancellationToken ct)
        => users.GetAllForAdminAsync(ct);

    public async Task<AdminUserDetailDto> GetAsync(Guid userId, CancellationToken ct)
        => await users.GetAdminDetailAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");

    public async Task<AdminUserDetailDto> CreateAsync(AdminCreateUserRequest request, CancellationToken ct)
    {
        EnsureRequired(request.Email, "Email");
        EnsureRequired(request.DisplayName, "DisplayName");
        EnsureRequired(request.Role, "Role");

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

        var studentSemesterId = await ResolveStudentSemesterAsync(request.Role, request.SemesterId, ct);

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
                ct);

            await repository.SetSingleRoleAsync(createdId, roleId, ct);
            if (studentSemesterId.HasValue)
                await studentSemesters.SetCurrentSemesterAsync(createdId, studentSemesterId.Value, ct);
            return createdId;
        }, ct);

        return await GetAsync(userId, ct);
    }

    public async Task UpdateAsync(Guid userId, AdminUpdateUserRequest request, CancellationToken ct)
    {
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
        var studentSemesterId = await ResolveStudentSemesterAsync(request.Role, request.SemesterId, ct);

        await unitOfWork.ExecuteAsync(async () =>
        {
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

            await repository.SetSingleRoleAsync(userId, roleId, ct);
            if (studentSemesterId.HasValue)
                await studentSemesters.SetCurrentSemesterAsync(userId, studentSemesterId.Value, ct);
        }, ct);
    }

    /// <summary>Vô hiệu hóa tài khoản; vẫn giữ lịch sử của người dùng.</summary>
    public Task DeleteAsync(Guid userId, CancellationToken ct)
        => repository.DeleteUserAsync(userId, ct);

    public Task<IReadOnlyList<string>> ListRolesAsync(CancellationToken ct)
        => roles.GetAllRoleNamesAsync(ct);

    public async Task<IReadOnlyList<AdminMajorStatsDto>> GetMajorStatsAsync(Guid? semesterId, CancellationToken ct)
    {
        var targetSemesterId = semesterId
            ?? await groups.GetActiveSemesterIdAsync(ct)
            ?? throw new ConflictException("Hiện không có học kỳ đang hoạt động.");

        return await users.GetMajorStatsAsync(targetSemesterId, ct);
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

    /// <summary>Sinh viên phải thuộc một học kỳ có sẵn; vai trò khác không cần học kỳ.</summary>
    private async Task<Guid?> ResolveStudentSemesterAsync(string role, Guid? semesterId, CancellationToken ct)
    {
        if (!string.Equals(role, "student", StringComparison.OrdinalIgnoreCase))
            return null;

        if (!semesterId.HasValue)
            throw new BadRequestException("Sinh viên bắt buộc có SemesterId.");
        if (await semesters.GetByIdAsync(semesterId.Value, ct) is null)
            throw new BadRequestException("Không tìm thấy học kỳ.");

        return semesterId;
    }
}
