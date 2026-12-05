using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Moderation;
using Teammy.Application.Moderation.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/moderation")]
public sealed class ForumModerationController(IForumModerationService service) : BaseApiController
{
    [HttpGet("posts/{postId:guid}/removal")]
    [Authorize]
    public async Task<ActionResult<ResponseData<string>>> Removal(Guid postId, CancellationToken ct)
        => Success(await service.GetRemovalReasonAsync(postId, CurrentUserId, ct));

    [HttpPost("posts/{postId:guid}/reports")]
    [HasPermission(Permissions.Reports.Submit)]
    public async Task<ActionResult<ResponseData<Guid>>> Report(Guid postId, SubmitPostReportRequest request, CancellationToken ct)
        => Success(await service.ReportPostAsync(postId, CurrentUserId, request.Reason, ct));

    [HttpGet("reports")]
    [HasPermission(Permissions.Reports.Moderate)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ModerationReportDto>>>> List(string? status, string? source,
        Guid? userId, bool repeatOnly, int page = 1, CancellationToken ct = default)
        => Success(await service.ListReportsAsync(status, source, userId, repeatOnly, page, ct));

    [HttpPost("reports/{reportId:guid}/resolve")]
    [HasPermission(Permissions.Reports.Moderate)]
    public async Task<ActionResult<ResponseData<object>>> Resolve(Guid reportId, ResolveReportRequest request, CancellationToken ct)
    {
        await service.ResolveAsync(reportId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpGet("users/{userId:guid}/sanctions")]
    [HasPermission(Permissions.Reports.Moderate)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<AccountSanctionDto>>>> ListSanctions(Guid userId, CancellationToken ct)
        => Success(await service.ListSanctionsAsync(userId, ct));

    [HttpPost("sanctions/{id:guid}/revoke")]
    [HasPermission(Permissions.Reports.Moderate)]
    public async Task<ActionResult<ResponseData<object>>> Revoke(Guid id, RevokeSanctionRequest request, CancellationToken ct)
    {
        await service.RevokeLockAsync(id, CurrentUserId, request.Reason, ct);
        return Success();
    }

    [HttpGet("terms")]
    [HasPermission(Permissions.Reports.ManageTerms)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<BannedTermDto>>>> Terms(CancellationToken ct)
        => Success(await service.ListTermsAsync(ct));

    [HttpPost("terms")]
    [HasPermission(Permissions.Reports.ManageTerms)]
    public async Task<ActionResult<ResponseData<Guid>>> AddTerm(SaveBannedTermRequest request, CancellationToken ct)
        => Success(await service.SaveTermAsync(null, request, CurrentUserId, ct));

    [HttpPost("terms/import")]
    [RequestSizeLimit(5_000_000)]
    [HasPermission(Permissions.Reports.ManageTerms)]
    public async Task<ActionResult<ResponseData<int>>> ImportTerms(IFormFile file, CancellationToken ct)
    {
        await using var content = OpenUpload(file);
        return Success(await service.ImportTermsAsync(content, CurrentUserId, ct));
    }

    [HttpPut("terms/{id:guid}")]
    [HasPermission(Permissions.Reports.ManageTerms)]
    public async Task<ActionResult<ResponseData<Guid>>> UpdateTerm(Guid id, SaveBannedTermRequest request, CancellationToken ct)
        => Success(await service.SaveTermAsync(id, request, CurrentUserId, ct));
}
