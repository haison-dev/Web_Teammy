using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DropRecruitmentCurrentMembersAndAddRoleAssignerKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "current_members",
                schema: "teammy",
                table: "recruitment_posts");

            // Bỏ người gán không còn tồn tại để khóa ngoại mới áp được.
            migrationBuilder.Sql(
                "UPDATE teammy.group_member_roles SET assigned_by = NULL " +
                "WHERE assigned_by IS NOT NULL AND assigned_by NOT IN (SELECT user_id FROM teammy.users);");

            migrationBuilder.CreateIndex(
                name: "IX_group_member_roles_assigned_by",
                schema: "teammy",
                table: "group_member_roles",
                column: "assigned_by");

            migrationBuilder.AddForeignKey(
                name: "group_member_roles_assigned_by_fkey",
                schema: "teammy",
                table: "group_member_roles",
                column: "assigned_by",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "group_member_roles_assigned_by_fkey",
                schema: "teammy",
                table: "group_member_roles");

            migrationBuilder.DropIndex(
                name: "IX_group_member_roles_assigned_by",
                schema: "teammy",
                table: "group_member_roles");

            migrationBuilder.AddColumn<int>(
                name: "current_members",
                schema: "teammy",
                table: "recruitment_posts",
                type: "int",
                nullable: true);
        }
    }
}
