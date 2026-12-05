using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSkillLevelsAndRequirementSpecs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "skill_levels",
                schema: "teammy",
                table: "users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "required_skill_specs",
                schema: "teammy",
                table: "recruitment_posts",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "skill_levels",
                schema: "teammy",
                table: "users");

            migrationBuilder.DropColumn(
                name: "required_skill_specs",
                schema: "teammy",
                table: "recruitment_posts");
        }
    }
}
