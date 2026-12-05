using System.Text.Json;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Application.Matching;

/// <summary>Đọc và ghi dữ liệu kỹ năng lưu dạng JSON (mã kỹ năng, cấp độ, yêu cầu).</summary>
public static class SkillData
{
    public static string NormalizeToken(string token) => token.Trim().ToLowerInvariant();

    /// <summary>Danh sách mã kỹ năng; chấp nhận cả mảng chuỗi lẫn mảng đối tượng có <c>token</c>.</summary>
    public static IReadOnlyList<string> ParseTokens(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array) return [];
            return doc.RootElement.EnumerateArray()
                .Select(e => e.ValueKind == JsonValueKind.String
                    ? e.GetString()
                    : e.ValueKind == JsonValueKind.Object && e.TryGetProperty("token", out var t) ? t.GetString() : null)
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => NormalizeToken(s!))
                .Distinct()
                .ToList();
        }
        catch (JsonException)
        {
            return [];
        }
    }

    /// <summary>Kỹ năng của một người: mã → cấp độ, null nếu chưa đánh giá.</summary>
    public static Dictionary<string, int?> ParseProfile(string? skillsJson, string? levelsJson)
    {
        var levels = ParseLevels(levelsJson);
        var profile = new Dictionary<string, int?>();
        foreach (var token in ParseTokens(skillsJson))
            profile[token] = levels.TryGetValue(token, out var level) ? level : null;
        return profile;
    }

    public static Dictionary<string, int> ParseLevels(string? json)
    {
        var result = new Dictionary<string, int>();
        if (string.IsNullOrWhiteSpace(json)) return result;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) return result;
            foreach (var property in doc.RootElement.EnumerateObject())
                if (property.Value.TryGetInt32(out var level) && level is >= SkillScale.MinLevel and <= SkillScale.MaxLevel)
                    result[NormalizeToken(property.Name)] = level;
        }
        catch (JsonException)
        {
        }
        return result;
    }

    /// <summary>
    /// Kiểm tra cấp độ người dùng gửi lên rồi trả JSON để lưu. Chỉ giữ cấp độ của kỹ năng đã chọn.
    /// </summary>
    public static string? SerializeLevels(IReadOnlyCollection<string> tokens, IReadOnlyDictionary<string, int>? levels)
    {
        if (levels is null || levels.Count == 0) return null;
        var chosen = tokens.Select(NormalizeToken).ToHashSet();
        var result = new SortedDictionary<string, int>();
        foreach (var (rawToken, level) in levels)
        {
            if (level is < SkillScale.MinLevel or > SkillScale.MaxLevel)
                throw new BadRequestException($"Cấp độ kỹ năng phải từ {SkillScale.MinLevel} đến {SkillScale.MaxLevel}.");
            var token = NormalizeToken(rawToken);
            if (chosen.Contains(token)) result[token] = level;
        }
        return result.Count == 0 ? null : JsonSerializer.Serialize(result);
    }

    /// <summary>Yêu cầu kỹ năng của bài tuyển: mã trong danh sách kỹ năng kèm cấu hình, thiếu cấu hình thì dùng mức tối thiểu.</summary>
    public static List<SkillRequirement> ParseRequirements(
        string? tokensJson, string? specsJson, int defaultMinLevel = SkillScale.LegacyMinLevel, int defaultWeight = SkillScale.LegacyWeight)
    {
        var specs = ParseSpecs(specsJson);
        return ParseTokens(tokensJson)
            .Select(token => specs.TryGetValue(token, out var spec)
                ? new SkillRequirement(token, spec.MinLevel, spec.Weight, spec.Required)
                : new SkillRequirement(token, defaultMinLevel, defaultWeight, false))
            .ToList();
    }

    public static Dictionary<string, SkillSpec> ParseSpecs(string? json)
    {
        var result = new Dictionary<string, SkillSpec>();
        if (string.IsNullOrWhiteSpace(json)) return result;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) return result;
            foreach (var property in doc.RootElement.EnumerateObject())
            {
                var value = property.Value;
                if (value.ValueKind != JsonValueKind.Object) continue;
                var minLevel = value.TryGetProperty("minLevel", out var l) && l.TryGetInt32(out var li) ? li : SkillScale.LegacyMinLevel;
                var weight = value.TryGetProperty("weight", out var w) && w.TryGetInt32(out var wi) ? wi : SkillScale.LegacyWeight;
                var required = value.TryGetProperty("required", out var r) && r.ValueKind == JsonValueKind.True;
                result[NormalizeToken(property.Name)] = new SkillSpec(
                    Math.Clamp(minLevel, SkillScale.MinLevel, SkillScale.MaxLevel),
                    Math.Clamp(weight, SkillScale.MinWeight, SkillScale.MaxWeight),
                    required);
            }
        }
        catch (JsonException)
        {
        }
        return result;
    }

    public static string? SerializeSpecs(IReadOnlyCollection<string> tokens, IReadOnlyDictionary<string, SkillSpec>? specs)
    {
        if (specs is null || specs.Count == 0) return null;
        var chosen = tokens.Select(NormalizeToken).ToHashSet();
        var result = new SortedDictionary<string, SkillSpec>();
        foreach (var (rawToken, spec) in specs)
        {
            if (spec.MinLevel is < SkillScale.MinLevel or > SkillScale.MaxLevel)
                throw new BadRequestException($"Cấp độ tối thiểu phải từ {SkillScale.MinLevel} đến {SkillScale.MaxLevel}.");
            if (spec.Weight is < SkillScale.MinWeight or > SkillScale.MaxWeight)
                throw new BadRequestException($"Trọng số kỹ năng phải từ {SkillScale.MinWeight} đến {SkillScale.MaxWeight}.");
            var token = NormalizeToken(rawToken);
            if (chosen.Contains(token)) result[token] = spec;
        }
        return result.Count == 0 ? null : JsonSerializer.Serialize(result, SpecJson);
    }

    // Tên thuộc tính camelCase khớp với cách ParseSpecs đọc lại.
    private static readonly JsonSerializerOptions SpecJson = new(JsonSerializerDefaults.Web);
}

/// <summary>Cấu hình một kỹ năng trong yêu cầu bài tuyển. Required: bắt buộc phải có, không chỉ cộng điểm.</summary>
public sealed record SkillSpec(int MinLevel, int Weight, bool Required);
