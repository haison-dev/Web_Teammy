using Teammy.Application.Users.Import.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IUserSpreadsheetImporter
{
    Task<byte[]> BuildTemplateAsync(CancellationToken ct);

    Task<ImportUsersOperation> ImportAsync(Stream excelStream, Guid performedByUserId, CancellationToken ct);

    Task<UserImportValidationResult> ValidateRowsAsync(
        IReadOnlyList<UserImportPayloadRow> rows,
        CancellationToken ct);
}
