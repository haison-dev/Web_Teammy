using Teammy.Application.Auth.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Users.Import.Dtos;

namespace Teammy.Application.Users.Services;

public sealed class UserImportService(IUserSpreadsheetImporter importer, IUnitOfWork unitOfWork, IAccountAuditService audit) : IUserImportService
{
    private static readonly string[] AllowedContentTypes =
    [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "application/octet-stream"
    ];

    public Task<byte[]> BuildTemplateAsync(CancellationToken ct)
        => importer.BuildTemplateAsync(ct);

    public async Task<ImportUsersOperation> ImportAsync(Stream content, string? contentType, Guid performedByUserId, CancellationToken ct)
    {
        if (contentType is null || !AllowedContentTypes.Contains(contentType))
            throw new BadRequestException("Loại tệp không hợp lệ. Vui lòng tải lên tệp Excel.");

        var operation = await unitOfWork.ExecuteAsync(() => importer.ImportAsync(content, performedByUserId, ct), ct);
        if (operation.Result.CreatedCount > 0)
            await audit.RecordAsync(performedByUserId, "STAFF_ACCOUNTS_IMPORTED",
                $"Đã cấp mật khẩu tạm cho {operation.Result.CreatedCount} tài khoản.", ct);

        return operation;
    }

    public Task<UserImportValidationResult> ValidateRowsAsync(IReadOnlyList<UserImportPayloadRow>? rows, CancellationToken ct)
        => rows is null
            ? throw new BadRequestException("Vui lòng gửi danh sách dòng dữ liệu (Rows).")
            : importer.ValidateRowsAsync(rows, ct);
}
