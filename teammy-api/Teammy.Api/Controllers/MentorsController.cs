using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Mentors.Dtos;
using Teammy.Application.Mentors.Services;

namespace Teammy.Api.Controllers;

[Route("api/mentors")]
public sealed class MentorsController(IMentorDirectoryService service) : BaseApiController
{
    /// <summary>Danh sách mentor của học kỳ để sinh viên tìm người hướng dẫn và nhắn tin.</summary>
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<MentorDirectoryDto>>> List([FromQuery] MentorDirectoryQuery query, CancellationToken ct)
        => Success(await service.ListAsync(CurrentUserId, query, ct));
}
