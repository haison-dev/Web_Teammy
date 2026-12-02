using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Chat.Services;

namespace Teammy.Api.Controllers;

[Route("api/chat/sessions")]
[Authorize]
public sealed class ChatSessionsController(IChatSessionMessageService service) : BaseApiController
{
    [HttpGet("{sessionId:guid}/messages")]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ChatMessageDto>>>> ListMessages([FromRoute] Guid sessionId, [FromQuery] int limit = 50, [FromQuery] int offset = 0, CancellationToken ct = default)
        => Success(await service.ListMessagesAsync(sessionId, CurrentUserId, limit, offset, ct));

    [HttpPost("{sessionId:guid}/messages")]
    public async Task<ActionResult<ResponseData<ChatMessageDto>>> SendMessage([FromRoute] Guid sessionId, [FromBody] SendChatMessageRequest request, CancellationToken ct)
        => Success(await service.SendMessageAsync(sessionId, CurrentUserId, request, ct));

    [HttpPost("{sessionId:guid}/messages/{messageId:guid}/pin")]
    public async Task<ActionResult<ResponseData<ChatMessageDto>>> PinMessage(Guid sessionId, Guid messageId, [FromBody] PinChatMessageRequest request, CancellationToken ct)
        => Success(await service.SetPinAsync(sessionId, messageId, CurrentUserId, request?.Pin ?? true, ct));

    [HttpDelete("{sessionId:guid}/messages/{messageId:guid}")]
    public async Task<ActionResult<ResponseData<ChatMessageDto>>> DeleteMessage(Guid sessionId, Guid messageId, CancellationToken ct)
        => Success(await service.DeleteMessageAsync(sessionId, messageId, CurrentUserId, ct));

    [HttpPost("{sessionId:guid}/read")]
    public async Task<ActionResult<ResponseData<object>>> MarkRead([FromRoute] Guid sessionId, [FromBody] MarkChatSessionReadRequest request, CancellationToken ct)
    {
        await service.MarkReadAsync(sessionId, CurrentUserId, request?.MessageId, ct);
        return Success();
    }
}
