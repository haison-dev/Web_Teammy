using Teammy.Application.Matching;

namespace Teammy.Tests.Matching;

public sealed class TeamFormationPlannerTests
{
    private static readonly FormationRules SoftwareRules = new(4, 5, ["frontend", "backend"],
        new Dictionary<string, IReadOnlySet<string>>
        {
            ["frontend"] = new HashSet<string> { "react", "css", "html" },
            ["backend"] = new HashSet<string> { "dotnet", "sql", "nodejs" },
            ["qa"] = new HashSet<string> { "selenium", "cypress" },
        });

    private static FormationStudent Student(string name, params string[] skills)
        => new(Guid.NewGuid(), name, skills.ToDictionary(s => s, _ => (int?)3), null);

    private static List<FormationStudent> Students(int frontend, int backend, int qa)
        => Enumerable.Range(0, frontend).Select(i => Student($"FE{i}", "react", "css"))
            .Concat(Enumerable.Range(0, backend).Select(i => Student($"BE{i}", "dotnet", "sql")))
            .Concat(Enumerable.Range(0, qa).Select(i => Student($"QA{i}", "selenium")))
            .ToList();

    [Fact]
    public void Moi_nhom_du_si_so_va_co_nguoi_frontend_lan_backend()
    {
        var plan = TeamFormationPlanner.Plan(Students(4, 4, 4), SoftwareRules);

        Assert.Equal(3, plan.Groups.Count);
        Assert.Empty(plan.Leftovers);
        foreach (var group in plan.Groups)
        {
            Assert.InRange(group.Members.Count, 4, 5);
            Assert.Contains(group.Members, m => m.Role == "frontend");
            Assert.Contains(group.Members, m => m.Role == "backend");
            Assert.Contains(group.Members, m => m.UserId == group.LeaderUserId);
        }
        Assert.Equal(12, plan.Groups.SelectMany(g => g.Members).Select(m => m.UserId).Distinct().Count());
    }

    [Fact]
    public void Thieu_nguoi_backend_thi_giam_so_nhom_va_giu_lai_phan_du()
    {
        // 9 sinh viên có thể lập 2 nhóm theo sĩ số, nhưng chỉ có 1 người backend nên chỉ lập được 1 nhóm.
        var plan = TeamFormationPlanner.Plan(Students(6, 1, 2), SoftwareRules);

        Assert.Single(plan.Groups);
        Assert.Equal(5, plan.Groups[0].Members.Count);
        Assert.Equal(4, plan.Leftovers.Count);
        Assert.All(plan.Leftovers, l => Assert.Contains("vai trò", l.Reason));
    }

    [Fact]
    public void Khong_co_ai_dam_nhan_backend_thi_khong_lap_nhom_va_neu_ly_do()
    {
        var plan = TeamFormationPlanner.Plan(Students(5, 0, 0), SoftwareRules);

        Assert.Empty(plan.Groups);
        Assert.Equal(5, plan.Leftovers.Count);
        Assert.All(plan.Leftovers, l => Assert.Contains("backend", l.Reason));
    }

    [Fact]
    public void Chua_du_si_so_toi_thieu_thi_giu_lai_ca_nhom()
    {
        var plan = TeamFormationPlanner.Plan(Students(1, 2, 0), SoftwareRules);

        Assert.Empty(plan.Groups);
        Assert.All(plan.Leftovers, l => Assert.Contains("sĩ số tối thiểu", l.Reason));
    }

    [Fact]
    public void Vuot_si_so_toi_da_thi_phan_du_duoc_giu_lai()
    {
        // 7 sinh viên, mỗi nhóm đúng 3 người: lập được 2 nhóm (6 người), người thứ 7 được giữ lại.
        var plan = TeamFormationPlanner.Plan(Students(4, 3, 0), new FormationRules(3, 3, ["frontend", "backend"], SoftwareRules.RoleTokens));

        Assert.Equal(2, plan.Groups.Count);
        Assert.All(plan.Groups, g => Assert.Equal(3, g.Members.Count));
        var leftover = Assert.Single(plan.Leftovers);
        Assert.Contains("sĩ số tối đa", leftover.Reason);
    }

    [Fact]
    public void Chuyen_nganh_khong_yeu_cau_vai_tro_thi_chi_chia_theo_si_so()
    {
        var rules = new FormationRules(3, 4, [], new Dictionary<string, IReadOnlySet<string>>());
        var students = Enumerable.Range(0, 7).Select(i => Student($"S{i}")).ToList();

        var plan = TeamFormationPlanner.Plan(students, rules);

        Assert.Equal(2, plan.Groups.Count);
        Assert.Empty(plan.Leftovers);
        Assert.All(plan.Groups, g => Assert.Null(g.MatchPercent));
    }

    [Fact]
    public void Vi_tri_mong_muon_giup_nhan_ra_vai_tro()
    {
        var rules = SoftwareRules;
        var student = new FormationStudent(Guid.NewGuid(), "A", new Dictionary<string, int?>(), "Backend Developer");
        Assert.Equal(25, TeamFormationPlanner.RoleFit(student, "backend", rules));
        Assert.Equal(0, TeamFormationPlanner.RoleFit(student, "frontend", rules));
        Assert.Equal(["frontend", "backend"], TeamFormationPlanner.InferRoles("Full-stack Developer"));
    }

    [Fact]
    public void Ket_qua_on_dinh_giua_cac_lan_chay()
    {
        var students = Students(5, 5, 3);
        var first = TeamFormationPlanner.Plan(students, SoftwareRules);
        var second = TeamFormationPlanner.Plan(students, SoftwareRules);
        Assert.Equal(first.Groups.Select(g => g.Members.Select(m => m.UserId)), second.Groups.Select(g => g.Members.Select(m => m.UserId)));
    }
}
