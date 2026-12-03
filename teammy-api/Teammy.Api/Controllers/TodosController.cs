using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Todos.Dtos;
using Teammy.Application.Todos.Services;

namespace Teammy.Api.Controllers;

/// <summary>Việc cần làm của người đang đăng nhập (trang chủ của mọi vai trò).</summary>
[Route("api/todos")]
[Authorize]
public sealed class TodosController(ITodoService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<TodoItemDto>>>> List(CancellationToken ct)
        => Success(await service.ListMyTodosAsync(CurrentUserId, User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? string.Empty, ct));
}
