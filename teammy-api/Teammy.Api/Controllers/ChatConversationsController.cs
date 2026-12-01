using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Chat.Services;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Controllers;

[Route("api/chat/conversations")]
[Authorize]
public sealed class ChatConversationsController(IChatConversationService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ConversationSummaryDto>>>> List(CancellationToken ct)
        => Success(await service.ListMyConversationsAsync(CurrentUserId, ct));

    [HttpPost]
    public async Task<ActionResult<ResponseData<ChatSessionRefDto>>> Create([FromBody] CreateDirectConversationRequest request, CancellationToken ct)
    {
        if (request.UserId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp userId.");

        var sessionId = await service.CreateDirectConversationAsync(CurrentUserId, request.UserId, ct);
        return Success(new ChatSessionRefDto(sessionId));
    }

    [HttpPost("{sessionId:guid}/pin")]
    public async Task<ActionResult<ResponseData<object>>> Pin([FromRoute] Guid sessionId, [FromBody] PinChatSessionRequest request, CancellationToken ct)
    {
        await service.SetPinAsync(sessionId, CurrentUserId, request?.Pin ?? true, ct);
        return Success();
    }
}
