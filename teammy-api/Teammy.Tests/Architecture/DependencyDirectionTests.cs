using System.Reflection;

namespace Teammy.Tests.Architecture;

/// <summary>Kiểm tra chiều phụ thuộc giữa các project (QUY_CHUAN_BACKEND §1, §4).</summary>
public sealed class DependencyDirectionTests
{
    private static readonly string[] ApplicationForbidden =
    [
        "Microsoft.EntityFrameworkCore",
        "Microsoft.AspNetCore",
        "Microsoft.Data.SqlClient",
        "Teammy.Infrastructure",
        "Teammy.Api",
    ];

    // Nợ kỹ thuật: assembly bị cấm mà Application/Domain vẫn tham chiếu.
    private static readonly IReadOnlySet<string> ApplicationKnownViolations = new HashSet<string>();
    private static readonly IReadOnlySet<string> DomainKnownViolations = new HashSet<string>();

    [Fact]
    public void B3_Application_KhongThamChieuHaTangHoacWeb()
    {
        var violations = Referenced(ArchitectureHelper.ApplicationAssembly)
            .Where(n => ApplicationForbidden.Any(p => n.StartsWith(p, StringComparison.Ordinal)))
            .Select(n => $"Teammy.Application tham chiếu {n}");

        ArchitectureHelper.AssertNoNewViolations("B3 §1/§4: Application không được tham chiếu EF Core, ASP.NET Core, SQL Server, Infrastructure, Api",
            violations, ApplicationKnownViolations);
    }

    [Fact]
    public void B3_Domain_ChiThamChieuBcl()
    {
        var violations = Referenced(ArchitectureHelper.DomainAssembly)
            .Where(n => !IsBcl(n))
            .Select(n => $"Teammy.Domain tham chiếu {n}");

        ArchitectureHelper.AssertNoNewViolations("B3 §1: Domain chỉ được tham chiếu BCL (không Teammy.*, EF Core, ASP.NET Core)",
            violations, DomainKnownViolations);
    }

    private static IEnumerable<string> Referenced(Assembly assembly)
        => assembly.GetReferencedAssemblies().Select(a => a.Name ?? "").Where(n => n.Length > 0).Distinct();

    private static bool IsBcl(string name)
        => name is "mscorlib" or "netstandard" or "System" || name.StartsWith("System.", StringComparison.Ordinal);
}
