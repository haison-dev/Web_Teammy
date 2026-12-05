using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Matching.Dtos;
using Teammy.Application.Matching.Services;

namespace Teammy.Api.Controllers;

[Route("api/recommendations")]
public sealed class RecommendationsController(IRecommendationService service) : BaseApiController
{
    [HttpGet("posts")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<RecommendedPostDto>>>> Posts([FromQuery] int limit = 20, CancellationToken ct = default)
        => Success(await service.RecommendPostsAsync(CurrentUserId, limit, ct));

    [HttpGet("groups/{groupId:guid}/candidates")]
    [Authorize]
    public async Task<ActionResult<ResponseData<RecommendedCandidatesDto>>> Candidates(Guid groupId, [FromQuery] Guid? postId, CancellationToken ct)
        => Success(await service.RecommendCandidatesAsync(groupId, CurrentUserId, postId, ct));

    [HttpGet("groups/{groupId:guid}/topics")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<RecommendedTopicDto>>>> Topics(Guid groupId, CancellationToken ct)
        => Success(await service.RecommendTopicsAsync(groupId, CurrentUserId, ct));

    [HttpGet("~/api/recruitment-posts/{postId:guid}/skill-requirements")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<SkillRequirementDto>>>> PostRequirements(Guid postId, CancellationToken ct)
        => Success(await service.GetPostRequirementsAsync(postId, ct));
}
