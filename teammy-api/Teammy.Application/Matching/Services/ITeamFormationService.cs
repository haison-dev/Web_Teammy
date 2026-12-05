using Teammy.Application.Matching.Dtos;

namespace Teammy.Application.Matching.Services;

public interface ITeamFormationService
{
    /// <summary>Đề xuất cách chia sinh viên chưa có nhóm. Không ghi dữ liệu.</summary>
    Task<TeamFormationPreviewDto> PreviewAsync(Guid semesterId, CancellationToken ct);

    /// <summary>Tạo các nhóm điều phối viên đã duyệt. Kiểm tra lại tình trạng từng sinh viên ngay lúc ghi.</summary>
    Task<ConfirmTeamFormationResultDto> ConfirmAsync(Guid actorUserId, ConfirmTeamFormationRequest request, CancellationToken ct);
}
