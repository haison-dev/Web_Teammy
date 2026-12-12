using Teammy.Api.Auth;
using Teammy.Api.Common;

namespace Teammy.Tests.Architecture;

/// <summary>Kiểm tra quy chuẩn controller (QUY_CHUAN_BACKEND §6, §11).</summary>
public sealed class ControllerConventionTests
{
    // Nợ kỹ thuật: action chưa ghi rõ quyền (chưa có vi phạm nào ở hiện trạng).
    private static readonly IReadOnlySet<string> MissingAuthKnownViolations = new HashSet<string>();

    // Nợ kỹ thuật: controller chưa đúng sealed/BaseApiController/ctor chỉ nhận I*Service. Chỉ được co lại.
    private static readonly IReadOnlySet<string> ControllerShapeKnownViolations = new HashSet<string>();

    // Ngoại lệ đã duyệt (không phải nợ): phụ thuộc thuộc tầng HTTP, không thể đưa vào service.
    // Thêm mục mới phải ghi lý do và được review.
    private static readonly IReadOnlyDictionary<Type, string> AllowedNonServiceDependencies = new Dictionary<Type, string>
    {
        [typeof(AuthCookieWriter)] = "Ghi/xóa cookie HttpOnly chứa access token; service không được biết HTTP (§4).",
    };

    // (a) Đúng quy chuẩn §6: đăng nhập/xác thực và danh mục chung (chuyên ngành, học kỳ, kỹ năng).
    private static readonly string[] AllowAnonymousCompliant =
    [
        "AuthController.Login",
        "AuthController.Logout",
        "MajorsController.List",
        "MajorsController.GetById",
        "SemestersController.List",
        "SemestersController.GetById",
        "SemestersController.GetActive",
        "SkillsController.List",
        "SkillsController.Get",
    ];

    // (b) Nợ kỹ thuật: nghi vi phạm §6, cần xem lại (đặc biệt endpoint trả thông tin cá nhân hoặc ghi dữ liệu).
    // Hiện trạng: chưa có action nào thuộc nhóm này.
    private static readonly string[] AllowAnonymousTechDebt = [];

    [Fact]
    public void B1_MoiAction_PhaiGhiRoQuyenTrenActionHoacController()
    {
        var violations = new List<string>();
        foreach (var controller in ArchitectureHelper.Controllers())
            foreach (var action in ArchitectureHelper.Actions(controller))
                if (!ArchitectureHelper.HasExplicitAuth(controller, action))
                    violations.Add(ArchitectureHelper.Key(controller, action));

        ArchitectureHelper.AssertNoNewViolations(
            "B1 §6: action thiếu [Authorize]/[AllowAnonymous] trên action hoặc controller (quyền ở BaseApiController không tính)",
            violations, MissingAuthKnownViolations);
    }

    [Fact]
    public void B1_BaseApiController_KhongDuocDungLamNoiGhiQuyen()
    {
        // Ghi nhận hiện trạng: BaseApiController không mang attribute quyền nào; nếu có thì phải chuyển về từng controller.
        var authAttributes = typeof(BaseApiController).GetCustomAttributes(inherit: false)
            .Where(a => a is Microsoft.AspNetCore.Authorization.IAuthorizeData or Microsoft.AspNetCore.Authorization.IAllowAnonymous)
            .Select(a => a.GetType().Name)
            .ToList();

        Assert.True(authAttributes.Count == 0,
            $"BaseApiController không được khai báo quyền (quy chuẩn yêu cầu ghi rõ trên action hoặc controller): {string.Join(", ", authAttributes)}");
    }

    [Fact]
    public void B2_AllowAnonymous_PhaiKhopWhitelist()
    {
        var expected = AllowAnonymousCompliant.Concat(AllowAnonymousTechDebt).ToHashSet(StringComparer.Ordinal);
        var actual = new HashSet<string>(StringComparer.Ordinal);
        foreach (var controller in ArchitectureHelper.Controllers())
            foreach (var action in ArchitectureHelper.Actions(controller))
                if (ArchitectureHelper.IsAnonymous(controller, action))
                    actual.Add(ArchitectureHelper.Key(controller, action));

        var extra = actual.Except(expected).Order(StringComparer.Ordinal).ToList();
        var missing = expected.Except(actual).Order(StringComparer.Ordinal).ToList();

        var lines = new List<string>();
        if (extra.Count > 0)
            lines.Add($"Action đang [AllowAnonymous] nhưng THỪA so với whitelist ({extra.Count}): {string.Join(", ", extra)}");
        if (missing.Count > 0)
            lines.Add($"Action có trong whitelist nhưng KHÔNG còn [AllowAnonymous] ({missing.Count}), hãy xóa khỏi whitelist: {string.Join(", ", missing)}");

        Assert.True(lines.Count == 0, string.Join(Environment.NewLine, lines));
    }

    [Fact]
    public void B4_Controller_SealedKeThuaBaseVaChiNhanInterfaceService()
    {
        var violations = new List<string>();
        foreach (var controller in ArchitectureHelper.Controllers())
        {
            if (!controller.IsSealed)
                violations.Add($"{controller.Name}: chưa khai báo sealed");
            if (!controller.IsSubclassOf(typeof(BaseApiController)))
                violations.Add($"{controller.Name}: không kế thừa BaseApiController");

            foreach (var ctor in controller.GetConstructors())
                foreach (var p in ctor.GetParameters())
                    if (!(p.ParameterType.IsInterface && IsServiceInterfaceName(p.ParameterType.Name))
                        && !AllowedNonServiceDependencies.ContainsKey(p.ParameterType))
                        violations.Add($"{controller.Name}: tham số '{p.Name}' kiểu {p.ParameterType.Name} không phải interface I*Service");
        }

        // Hub SignalR (GroupChatHub, NotificationHub) nằm ở Teammy.Api/Hubs; lượt này chưa kiểm hub.
        ArchitectureHelper.AssertNoNewViolations("B4 §6: hình dạng controller", violations, ControllerShapeKnownViolations);
    }

    private static bool IsServiceInterfaceName(string name)
        => name.Length > "IService".Length && name[0] == 'I' && name.EndsWith("Service", StringComparison.Ordinal);
}
