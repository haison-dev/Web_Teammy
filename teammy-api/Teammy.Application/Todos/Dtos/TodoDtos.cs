namespace Teammy.Application.Todos.Dtos;

/// <summary>
/// Một việc người dùng cần xử lý, hiển thị ở trang chủ "Việc cần làm".
/// Kind: invitation | mentor_invitation | no_group | applications | recruit | choose_topic | wait_mentor | activate | task_due.
/// Priority: high (cần làm ngay) | normal | low (chỉ để biết).
/// </summary>
public sealed record TodoItemDto(
    string Kind,
    string Priority,
    string Title,
    string? Detail,
    Guid? GroupId,
    string? GroupName,
    Guid? RefId,
    DateTime? DueAt,
    int? Count);
