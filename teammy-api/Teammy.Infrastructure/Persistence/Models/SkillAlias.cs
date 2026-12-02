namespace Teammy.Infrastructure.Persistence.Models;

public partial class SkillAlias
{
    public string Alias { get; set; } = null!;

    public string Token { get; set; } = null!;

    public virtual SkillDictionary TokenNavigation { get; set; } = null!;
}
