using System.Net.Mail;
using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Auth.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Semesters.Services;

public sealed class SemesterStudentService(
    ISemesterReadOnlyQueries semesters,
    IStudentSemesterReadOnlyQueries students,
    IStudentSemesterWriteRepository enrollment,
    IUserReadOnlyQueries users,
    IUserWriteRepository userWrites,
    IUserRepository accounts,
    IRoleReadOnlyQueries roles,
    IMajorReadOnlyQueries majors,
    IGroupRepository groupRepository,
    ISpreadsheetService spreadsheets,
    ITemporaryPasswordService temporaryPasswords,
    IAccountSessionNotifier sessions,
    IActivityLogService activityLog,
    ILogger<SemesterStudentService> logger,
    IUnitOfWork unitOfWork) : ISemesterStudentService
{
    private static readonly string[] Headers = ["Email", "DisplayName", "StudentCode", "MajorName"];

    public byte[] Template()
        => spreadsheets.CreateTemplate("Sinh viên", Headers, ["sinhvien@example.com", "Nguyễn Văn An", "SV001", "Software Engineering"]);

    public async Task<IReadOnlyList<SemesterStudentDto>> ListAsync(Guid semesterId, CancellationToken ct)
    {
        await EnsureSemesterExistsAsync(semesterId, ct);
        return await students.ListStudentsAsync(semesterId, ct);
    }

    public async Task<IReadOnlyList<EnrollmentCandidateDto>> SearchCandidatesAsync(Guid semesterId, string? query, CancellationToken ct)
    {
        await EnsureSemesterExistsAsync(semesterId, ct);
        var keyword = query?.Trim() ?? string.Empty;
        if (keyword.Length > 150)
            throw new BadRequestException("Từ khóa không được dài quá 150 ký tự.");
        return await students.SearchCandidatesAsync(semesterId, keyword, ct);
    }

    public async Task<int> EnrollAsync(Guid semesterId, EnrollStudentsRequest request, Guid actorId, CancellationToken ct)
    {
        var reason = request.Reason?.Trim();
        if (string.IsNullOrEmpty(reason) || reason.Length > 500)
            throw new BadRequestException("Vui lòng nhập lý do tối đa 500 ký tự.");
        if (request.UserIds is not { Count: > 0 and <= 100 } ids || ids.Contains(Guid.Empty))
            throw new BadRequestException("Vui lòng chọn từ 1 đến 100 sinh viên hợp lệ.");
        await EnsureSemesterExistsAsync(semesterId, ct);

        var enrolled = await unitOfWork.ExecuteAsync(async () =>
        {
            var changed = new List<Guid>();
            foreach (var id in ids.Distinct().Order())
            {
                if (!await groupRepository.LockMembershipUserAsync(id, ct)
                    || await users.GetAdminDetailAsync(id, ct) is not { Role: "student", IsActive: true } student)
                    throw new ConflictException("Danh sách có tài khoản không phải sinh viên đang hoạt động.");
                if (await students.GetCurrentSemesterIdAsync(id, ct) == semesterId)
                    continue;
                if (!student.MajorId.HasValue)
                    throw new ConflictException("Cần bổ sung chuyên ngành của sinh viên trước khi thêm vào học kỳ.");
                // Đổi kỳ hiện tại sẽ làm sinh viên mất quyền vào nhóm đang học ở kỳ khác.
                if (await students.HasOpenGroupInOtherSemesterAsync(id, semesterId, ct))
                    throw new ConflictException("Danh sách có sinh viên đang ở trong nhóm của học kỳ khác.");

                await enrollment.SetCurrentSemesterAsync(id, semesterId, ct);
                changed.Add(id);
            }
            return changed;
        }, ct);

        if (enrolled.Count > 0)
            await LogAsync(actorId, semesterId, null, "SEMESTER_STUDENTS_ENROLLED",
                $"Đã thêm {enrolled.Count} sinh viên vào học kỳ.", ct, new { reason, userIds = enrolled });
        return enrolled.Count;
    }

    public async Task<byte[]> ImportAsync(Guid semesterId, Stream content, Guid actorId, CancellationToken ct)
    {
        await EnsureSemesterExistsAsync(semesterId, ct);
        var rows = spreadsheets.ReadRows(content, Headers);
        if (rows.Count == 0)
            throw new BadRequestException("Danh sách sinh viên đang trống.");

        var roleId = await roles.GetRoleIdByNameAsync("student", ct)
            ?? throw new ConflictException("Chưa cấu hình vai trò sinh viên.");

        var (file, count) = await unitOfWork.ExecuteAsync(async () =>
        {
            var created = new List<TemporaryPasswordRow>();
            var seenEmails = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var seenCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var row in rows.OrderBy(row => row["Email"], StringComparer.OrdinalIgnoreCase))
            {
                var email = row["Email"];
                var name = row["DisplayName"];
                var code = row["StudentCode"].Trim();
                if (!MailAddress.TryCreate(email, out var address) || !string.Equals(address.Address, email, StringComparison.OrdinalIgnoreCase)
                    || string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(code))
                    throw RowError(row, "Vui lòng nhập email hợp lệ, họ tên và mã sinh viên.");
                if (!seenEmails.Add(email) || !seenCodes.Add(code))
                    throw RowError(row, "Email hoặc mã sinh viên bị trùng trong tệp.");

                var userId = await users.GetUserIdByEmailAsync(email, ct);
                var codeOwner = await users.GetUserIdByStudentCodeAsync(code, ct);
                if (codeOwner is not null && codeOwner != userId)
                    throw RowError(row, "Mã sinh viên thuộc tài khoản khác.");

                if (userId is Guid existingId)
                {
                    if (!await groupRepository.LockMembershipUserAsync(existingId, ct)
                        || await users.GetAdminDetailAsync(existingId, ct) is not { Role: "student" } existing
                        || (!string.IsNullOrEmpty(existing.StudentCode)
                            && !string.Equals(existing.StudentCode, code, StringComparison.OrdinalIgnoreCase)))
                        throw RowError(row, "Email hoặc mã sinh viên không khớp với tài khoản sinh viên hiện có.");

                    if (await students.GetCurrentSemesterIdAsync(existingId, ct) == semesterId)
                        continue;
                    if (!existing.MajorId.HasValue)
                        throw RowError(row, "Cần bổ sung chuyên ngành của sinh viên trước khi thêm vào học kỳ.");
                    if (await students.HasOpenGroupInOtherSemesterAsync(existingId, semesterId, ct))
                        throw RowError(row, "Sinh viên đang ở trong nhóm của học kỳ khác.");

                    await enrollment.SetCurrentSemesterAsync(existingId, semesterId, ct);
                    continue;
                }

                var majorName = row["MajorName"].Trim();
                if (majorName.Length == 0)
                    throw RowError(row, "Sinh viên mới phải có chuyên ngành.");
                var majorId = await majors.FindMajorIdByNameAsync(majorName, ct)
                    ?? throw RowError(row, "Không tìm thấy chuyên ngành trong danh mục.");

                var password = temporaryPasswords.Issue();
                var newId = await userWrites.CreateUserAsync(email, name, code, null, majorId, null, null, password.Credential, ct);
                await userWrites.AssignRoleAsync(newId, roleId, ct);
                await enrollment.SetCurrentSemesterAsync(newId, semesterId, ct);
                created.Add(new TemporaryPasswordRow(email, name, code, password));
            }

            return (temporaryPasswords.Export(created), created.Count);
        }, ct);

        await LogAsync(actorId, semesterId, null, "SEMESTER_STUDENTS_IMPORTED",
            $"Đã nhập danh sách sinh viên và cấp mật khẩu tạm cho {count} tài khoản.", ct);
        return file;
    }

    public async Task<byte[]> ReissueAsync(Guid semesterId, Guid userId, Guid actorId, CancellationToken ct)
    {
        await EnsureSemesterExistsAsync(semesterId, ct);
        var file = await unitOfWork.ExecuteAsync(async () =>
        {
            if (!await groupRepository.LockMembershipUserAsync(userId, ct)
                || await users.GetAdminDetailAsync(userId, ct) is not { Role: "student", IsActive: true } user
                || await students.GetCurrentSemesterIdAsync(userId, ct) != semesterId)
                throw new NotFoundException("Không tìm thấy sinh viên đang hoạt động trong học kỳ này.");

            var credentials = await accounts.GetCredentialsAsync(userId, ct)
                ?? throw new NotFoundException("Không tìm thấy tài khoản sinh viên.");
            if (!credentials.Session.MustChangePassword && credentials.PasswordHash is not null)
                throw new ConflictException("Sinh viên đã có mật khẩu chính thức. Vui lòng dùng chức năng đặt lại mật khẩu.");

            var password = temporaryPasswords.Issue();
            if (!await accounts.SetPasswordAsync(userId, password.Credential.PasswordHash, credentials.Session.SecurityStamp,
                password.Credential.ExpiresAt, ct))
                throw new ConflictException("Tài khoản vừa thay đổi. Vui lòng thử lại.");

            return temporaryPasswords.Export([new TemporaryPasswordRow(user.Email, user.DisplayName, user.StudentCode, password)]);
        }, ct);

        sessions.Disconnect(userId);
        await LogAsync(actorId, semesterId, userId, "STUDENT_TEMP_PASSWORD_REISSUED", "Đã cấp lại mật khẩu tạm.", ct);
        return file;
    }

    private async Task EnsureSemesterExistsAsync(Guid semesterId, CancellationToken ct)
    {
        if (await semesters.GetByIdAsync(semesterId, ct) is null)
            throw new NotFoundException("Không tìm thấy học kỳ.");
    }

    private static BadRequestException RowError(SpreadsheetRow row, string message)
        => new($"Dòng {row.Number}: {message}");

    private async Task LogAsync(Guid actorId, Guid semesterId, Guid? userId, string action, string message, CancellationToken ct, object? metadata = null)
    {
        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "semester", action)
            {
                EntityId = semesterId,
                TargetUserId = userId,
                Message = message,
                Metadata = metadata
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không ghi được nhật ký thao tác tài khoản của học kỳ {SemesterId}.", semesterId);
        }
    }
}
