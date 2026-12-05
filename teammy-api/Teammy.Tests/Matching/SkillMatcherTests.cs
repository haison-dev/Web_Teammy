using Teammy.Application.Common.Exceptions;
using Teammy.Application.Matching;

namespace Teammy.Tests.Matching;

public sealed class SkillMatcherTests
{
    private static Dictionary<string, int?> Have(params (string Token, int? Level)[] skills)
        => skills.ToDictionary(s => s.Token, s => s.Level);

    [Fact]
    public void Khong_co_yeu_cau_thi_khong_cham_diem()
    {
        var result = SkillMatcher.Score([], Have(("react", 3)));
        Assert.Null(result.MatchPercent);
        Assert.True(result.MeetsRequired);
    }

    [Fact]
    public void Dung_cong_thuc_trong_so_nhan_ti_le_cap_do()
    {
        // React cần cấp 4 (trọng số 3), có cấp 2: được 3 × 0,5 = 1,5. CSS cần cấp 2 (trọng số 1), có cấp 3: được đủ 1.
        var requirements = new List<SkillRequirement> { new("react", 4, 3, false), new("css", 2, 1, false) };
        var result = SkillMatcher.Score(requirements, Have(("react", 2), ("css", 3)));
        Assert.Equal(63, result.MatchPercent); // 100 × 2,5 / 4 = 62,5 làm tròn lên
    }

    [Fact]
    public void Ky_nang_nen_tang_van_duoc_diem_khi_thieu_React()
    {
        var requirements = new List<SkillRequirement>
        {
            new("react", 3, 3, false), new("javascript", 2, 2, false), new("html", 1, 1, false), new("css", 1, 1, false),
        };
        var result = SkillMatcher.Score(requirements, Have(("angular", 4), ("javascript", 3), ("html", 3), ("css", 3)));
        Assert.Equal(57, result.MatchPercent); // (0 + 2 + 1 + 1) / 7
        Assert.Contains("react", result.MissingSkills);
        Assert.True(result.MeetsRequired);
    }

    [Fact]
    public void Thieu_ky_nang_bat_buoc_thi_khong_dat_dieu_kien()
    {
        var requirements = new List<SkillRequirement> { new("react", 2, 3, true), new("css", 1, 1, false) };
        Assert.False(SkillMatcher.Score(requirements, Have(("css", 4))).MeetsRequired);
        Assert.False(SkillMatcher.Score(requirements, Have(("react", 1), ("css", 4))).MeetsRequired);
        Assert.True(SkillMatcher.Score(requirements, Have(("react", 2))).MeetsRequired);
    }

    [Fact]
    public void Ky_nang_chua_co_cap_do_chi_duoc_mot_phan_va_duoc_ghi_nhan()
    {
        var requirements = new List<SkillRequirement> { new("react", 3, 2, true), new("git", 1, 2, false) };
        var result = SkillMatcher.Score(requirements, Have(("react", null), ("git", null)));
        Assert.Equal(75, result.MatchPercent); // react 2 × 0,5 + git đủ điểm vì chỉ cần có kỹ năng
        Assert.Equal(["react"], result.UnratedSkills);
        Assert.True(result.MeetsRequired);
    }
}

public sealed class SkillDataTests
{
    [Fact]
    public void Doc_ca_mang_chuoi_va_mang_doi_tuong()
    {
        Assert.Equal(["react", "css"], SkillData.ParseTokens("[\"React\",{\"token\":\"css\"},\"react\"]"));
        Assert.Empty(SkillData.ParseTokens("khong-phai-json"));
    }

    [Fact]
    public void Ho_so_cu_khong_co_cap_do_thi_cap_do_la_null()
    {
        var profile = SkillData.ParseProfile("[\"react\",\"css\"]", "{\"react\":3}");
        Assert.Equal(3, profile["react"]);
        Assert.Null(profile["css"]);
    }

    [Fact]
    public void Chi_luu_cap_do_cua_ky_nang_da_chon_va_kiem_tra_thang_do()
    {
        var json = SkillData.SerializeLevels(["react"], new Dictionary<string, int> { ["React"] = 3, ["vue"] = 2 });
        Assert.Equal("{\"react\":3}", json);
        Assert.Throws<BadRequestException>(() => SkillData.SerializeLevels(["react"], new Dictionary<string, int> { ["react"] = 5 }));
    }

    [Fact]
    public void Yeu_cau_thieu_cau_hinh_dung_muc_mac_dinh()
    {
        var requirements = SkillData.ParseRequirements(
            "[\"react\",\"css\"]", "{\"react\":{\"minLevel\":3,\"weight\":3,\"required\":true}}");
        Assert.Equal(new SkillRequirement("react", 3, 3, true), requirements[0]);
        Assert.Equal(new SkillRequirement("css", SkillScale.LegacyMinLevel, SkillScale.LegacyWeight, false), requirements[1]);
    }

    [Fact]
    public void Cau_hinh_ghi_ra_doc_lai_dung()
    {
        var json = SkillData.SerializeSpecs(["react", "css"],
            new Dictionary<string, SkillSpec> { ["React"] = new(3, 2, true), ["vue"] = new(1, 1, false) });

        var requirements = SkillData.ParseRequirements("[\"react\",\"css\"]", json);

        Assert.Equal(new SkillRequirement("react", 3, 2, true), requirements[0]);
        Assert.Equal(SkillScale.LegacyMinLevel, requirements[1].MinLevel);
        Assert.DoesNotContain("vue", json!);
    }

    [Fact]
    public void Trong_so_ngoai_thang_bi_tu_choi()
    {
        Assert.Throws<BadRequestException>(() => SkillData.SerializeSpecs(["react"],
            new Dictionary<string, SkillSpec> { ["react"] = new(2, 4, false) }));
    }
}
