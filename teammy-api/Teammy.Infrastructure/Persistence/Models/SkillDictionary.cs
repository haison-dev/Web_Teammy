namespace Teammy.Infrastructure.Persistence.Models;

public partial class SkillDictionary
{
    public string Token { get; set; } = null!;

    public string Role { get; set; } = null!;

    public string Major { get; set; } = null!;

    public virtual ICollection<SkillAlias> SkillAliases { get; set; } = new List<SkillAlias>();
}
