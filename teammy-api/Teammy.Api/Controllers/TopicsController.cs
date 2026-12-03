using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Topics.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Topics.Services;

namespace Teammy.Api.Controllers;

[Route("api/topics")]
public sealed class TopicsController(ITopicService service) : BaseApiController
{
    public sealed class CreateTopicFormRequest
    {
        public Guid SemesterId { get; init; }
        public Guid? MajorId { get; init; }
        public string Title { get; init; } = string.Empty;
        public string? Description { get; init; }
        public string Status { get; init; } = "open";
        public List<string>? MentorEmails { get; init; }
    }

    public sealed class UpdateTopicFormRequest
    {
        public Guid? SemesterId { get; init; }
        public Guid? MajorId { get; init; }
        public string Title { get; init; } = string.Empty;
        public string? Description { get; init; }
        public string Status { get; init; } = "open";
        public List<string>? MentorEmails { get; init; }
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<TopicListItemDto>>>> GetAll(
        [FromQuery] string? q,
        [FromQuery] Guid? semesterId,
        [FromQuery] string? status,
        [FromQuery] Guid? majorId,
        [FromQuery] string? ownedBy,
        CancellationToken ct)
        => Success(await service.GetAllAsync(q, semesterId, status, majorId, ownedBy, CurrentUserId, ct));

    [HttpGet("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<TopicDetailDto>>> GetById(Guid id, CancellationToken ct)
        => Success(await service.GetByIdAsync(id, ct));

    [HttpPost]
    [HasPermission(Permissions.Topics.Manage)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create([FromForm] CreateTopicFormRequest form, CancellationToken ct)
    {
        var request = new CreateTopicRequest(
            form.SemesterId, form.MajorId, form.Title, form.Description, form.Status, form.MentorEmails ?? []);

        return Success(new CreatedDto(await service.CreateAsync(CurrentUserId, request, ct)));
    }

    [HttpPut("{id:guid}")]
    [HasPermission(Permissions.Topics.Manage)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<object>>> Update(Guid id, [FromForm] UpdateTopicFormRequest form, CancellationToken ct)
    {
        var request = new UpdateTopicRequest(
            form.SemesterId, form.MajorId, form.Title, form.Description, form.Status, form.MentorEmails ?? []);

        await service.UpdateAsync(id, request, ct);
        return Success();
    }

    [HttpDelete("{id:guid}")]
    [HasPermission(Permissions.Topics.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return Success();
    }

    [HttpGet("template")]
    [HasPermission(Permissions.Topics.Manage)]
    public async Task<IActionResult> GetTemplate(CancellationToken ct)
        => File(await service.BuildTemplateAsync(ct), "application/zip", "TopicRegistrationPackage.zip");

    [HttpPost("import")]
    [HasPermission(Permissions.Topics.Manage)]
    [DisableRequestSizeLimit]
    [RequestFormLimits(MultipartBodyLengthLimit = 2L * 1024 * 1024 * 1024, ValueLengthLimit = int.MaxValue)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<TopicImportResult>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        return Success(await service.ImportAsync(CurrentUserId, stream, file.FileName, ct));
    }

    [HttpPost("import/validate")]
    [HasPermission(Permissions.Topics.Manage)]
    public async Task<ActionResult<ResponseData<TopicImportValidationResult>>> ValidateImport([FromBody] TopicImportValidationRequest request, CancellationToken ct)
        => Success(await service.ValidateImportAsync(request, ct));
}
