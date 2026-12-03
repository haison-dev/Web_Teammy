using Teammy.Application.Users.Import.Dtos;

namespace Teammy.Application.Users.Services;

public interface IUserImportService
{
    Task<byte[]> BuildTemplateAsync(CancellationToken ct);
    Task<ImportUsersOperation> ImportAsync(Stream content, string? contentType, Guid performedByUserId, CancellationToken ct);
    Task<UserImportValidationResult> ValidateRowsAsync(IReadOnlyList<UserImportPayloadRow>? rows, CancellationToken ct);
}
