using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Groups.Services;

public sealed class WorkspaceWriteService(
    IGroupRepository groups,
    IKanbanRepository kanban,
    IUnitOfWork unitOfWork) : IWorkspaceWriteService
{
    public Task ExecuteAsync(Guid groupId, Func<Task> write, CancellationToken ct)
        => ExecuteAsync(groupId, async () =>
        {
            await write();
            return true;
        }, ct);

    public Task<T> ExecuteAsync<T>(Guid groupId, Func<Task<T>> write, CancellationToken ct)
        => unitOfWork.ExecuteAsync(async () =>
        {
            var status = await GetLockedStatusAsync(groupId, ct);
            if (string.Equals(status, "closed", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Nhóm đã đóng. Không thể chỉnh sửa không gian làm việc.");
            // Nhóm chờ đóng cũng khóa ghi để mentor chấm trên dữ liệu cố định; mentor từ chối thì mở lại.
            if (string.Equals(status, "pending_close", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Nhóm đang chờ mentor xác nhận đóng. Không thể chỉnh sửa không gian làm việc.");

            return await write();
        }, ct);

    public Task InitializeBoardAsync(Guid groupId, CancellationToken ct)
        => unitOfWork.ExecuteAsync(async () =>
        {
            var status = await GetLockedStatusAsync(groupId, ct);
            if (!string.Equals(status, "closed", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(status, "pending_close", StringComparison.OrdinalIgnoreCase))
                await kanban.EnsureBoardForGroupAsync(groupId, ct);
        }, ct);

    private async Task<string> GetLockedStatusAsync(Guid groupId, CancellationToken ct)
        => await groups.LockGroupStatusAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
}
