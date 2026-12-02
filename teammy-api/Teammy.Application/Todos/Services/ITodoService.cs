using Teammy.Application.Todos.Dtos;

namespace Teammy.Application.Todos.Services;

public interface ITodoService
{
    /// <summary>Việc cần làm của người dùng trong học kỳ đang mở, xếp theo mức ưu tiên rồi hạn chót.
    /// isStudent: chỉ sinh viên mới nhận việc "chưa có nhóm".</summary>
    Task<IReadOnlyList<TodoItemDto>> ListMyTodosAsync(Guid currentUserId, bool isStudent, CancellationToken ct);
}
