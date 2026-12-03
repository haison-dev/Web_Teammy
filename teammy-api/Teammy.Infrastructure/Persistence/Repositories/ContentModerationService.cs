using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Caching.Memory;
using Teammy.Application.Moderation;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ContentModerationService(IForumModerationRepository repository, IMemoryCache cache) : IContentModerationService
{
    private const string CacheKey = "forum:moderation:terms";
    private static readonly Regex Repetitions = new(@"([\p{L}\p{N}])\1+", RegexOptions.CultureInvariant);

    public async Task<ModerationCheck> CheckAsync(string text, CancellationToken ct)
    {
        var entries = await cache.GetOrCreateAsync(CacheKey, async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5);
            var terms = await repository.ListTermsAsync(activeOnly: true, ct);
            return terms.Select(term => (Term: term, Pattern: BuildPattern(term.Term)))
                .Where(pair => pair.Pattern is not null).ToArray();
        });
        var normalized = Normalize(text);
        var matches = entries!.Where(entry => entry.Pattern!.IsMatch(normalized)).Select(entry => entry.Term).ToArray();
        return new ModerationCheck(matches.Any(term => term.Severity == "block"),
            matches.Select(term => term.Term).Distinct().ToArray(), text[..Math.Min(text.Length, 8000)]);
    }

    public void Invalidate() => cache.Remove(CacheKey);

    private static Regex? BuildPattern(string term)
    {
        var characters = Normalize(term).Where(char.IsLetterOrDigit).Select(c => Regex.Escape(c.ToString())).ToArray();
        if (characters.Length == 0)
            return null;
        // Giữ ranh giới từ, kể cả khi người viết chèn dấu hoặc khoảng trắng giữa các ký tự.
        var pattern = string.Join(@"[\p{P}\p{S}\s]*", characters);
        return new Regex($@"(^|[^\p{{L}}\p{{N}}]){pattern}($|[^\p{{L}}\p{{N}}])",
            RegexOptions.CultureInvariant | RegexOptions.NonBacktracking);
    }

    private static string Normalize(string text)
    {
        var result = new StringBuilder(text.Length);
        foreach (var c in text.ToLowerInvariant().Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark)
                continue;
            result.Append(c switch { 'đ' => 'd', '0' => 'o', '1' => 'i', '@' => 'a', '3' => 'e', _ => c });
        }
        return Repetitions.Replace(result.ToString(), "$1");
    }
}
