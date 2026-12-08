using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EnforceGroupChatAndOpenRecruitmentUniqueness : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (
                    SELECT 1 FROM teammy.chat_sessions
                    WHERE [type] IN ('group', 'project') AND group_id IS NULL
                )
                    THROW 52001, 'DB-01: Group and project sessions must have a group before migration.', 1;

                IF EXISTS (
                    SELECT 1 FROM teammy.chat_sessions WHERE [type] = 'group'
                    GROUP BY group_id HAVING COUNT_BIG(*) > 1
                )
                    THROW 52002, 'DB-01: Resolve duplicate group sessions before migration.', 1;

                IF EXISTS (
                    SELECT 1 FROM teammy.recruitment_posts WHERE post_type = 'group_hiring' AND [status] = 'open'
                    GROUP BY group_id HAVING COUNT_BIG(*) > 1
                )
                    THROW 52003, 'DB-03: Resolve duplicate open group recruitment posts before migration.', 1;
                """);

            migrationBuilder.CreateIndex(
                name: "ux_posts_group_hiring_open",
                schema: "teammy",
                table: "recruitment_posts",
                column: "group_id",
                unique: true,
                filter: "[post_type] = 'group_hiring' AND [status] = 'open'");

            migrationBuilder.CreateIndex(
                name: "ux_chat_group_single",
                schema: "teammy",
                table: "chat_sessions",
                column: "group_id",
                unique: true,
                filter: "[type] = 'group'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_chat_sessions_group_required",
                schema: "teammy",
                table: "chat_sessions",
                sql: "[type] NOT IN ('group','project') OR [group_id] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_posts_group_hiring_open",
                schema: "teammy",
                table: "recruitment_posts");

            migrationBuilder.DropIndex(
                name: "ux_chat_group_single",
                schema: "teammy",
                table: "chat_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_chat_sessions_group_required",
                schema: "teammy",
                table: "chat_sessions");
        }
    }
}
