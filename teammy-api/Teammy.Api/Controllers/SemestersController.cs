using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Semesters.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Semesters.Services;

namespace Teammy.Api.Controllers;

[Route("api/semesters")]
public sealed class SemestersController(ISemesterService service) : BaseApiController
{
    [HttpPost]
    [HasPermission(Permissions.Semesters.Manage)]
    public async Task<ActionResult<ResponseData<SemesterDetailDto>>> Create([FromBody] SemesterUpsertRequest req, CancellationToken ct)
    {
        var id = await service.CreateAsync(req, ct);
        return Success(await service.GetSemesterAsync(id, ct));
    }

    [HttpPut("{id:guid}")]
    [HasPermission(Permissions.Semesters.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid id, [FromBody] SemesterUpsertRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(id, req, ct);
        return Success();
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<IReadOnlyList<SemesterSummaryDto>>>> List(CancellationToken ct)
        => Success(await service.GetSemestersAsync(ct));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<SemesterDetailDto>>> GetById([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetSemesterAsync(id, ct));

    [HttpGet("active")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<SemesterDetailDto>>> GetActive(CancellationToken ct)
        => Success(await service.GetActiveSemesterAsync(ct));

    [HttpGet("{id:guid}/policy")]
    [HasPermission(Permissions.Semesters.Policy, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<SemesterPolicyDto>>> GetPolicy([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetPolicyAsync(id, ct));

    [HttpPut("{id:guid}/policy")]
    [HasPermission(Permissions.Semesters.Policy)]
    public async Task<ActionResult<ResponseData<object>>> UpsertPolicy([FromRoute] Guid id, [FromBody] SemesterPolicyUpsertRequest req, CancellationToken ct)
    {
        await service.UpsertPolicyAsync(id, req, ct);
        return Success();
    }

    public sealed record MentorLimitRequest(int MaxGroupsPerMentor);

    [HttpPut("{id:guid}/policy/mentor-limit")]
    [HasPermission(Permissions.Semesters.Policy)]
    public async Task<ActionResult<ResponseData<object>>> SetMentorLimit(Guid id, [FromBody] MentorLimitRequest req, CancellationToken ct)
    {
        await service.SetMentorLimitAsync(id, req.MaxGroupsPerMentor, ct);
        return Success();
    }

    [HttpPost("{id:guid}/activate")]
    [HasPermission(Permissions.Semesters.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Activate(Guid id, CancellationToken ct)
    {
        await service.ActivateAsync(id, ct);
        return Success();
    }
}
