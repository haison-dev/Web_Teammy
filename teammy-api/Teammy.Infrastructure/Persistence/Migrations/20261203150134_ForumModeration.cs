using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ForumModeration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_user_reports_reporter_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropCheckConstraint(
                name: "ck_recruitment_posts_status",
                schema: "teammy",
                table: "recruitment_posts");

            migrationBuilder.AddColumn<string>(
                name: "content_snapshot",
                schema: "teammy",
                table: "user_reports",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "matched_terms",
                schema: "teammy",
                table: "user_reports",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "resolution",
                schema: "teammy",
                table: "user_reports",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "resolution_note",
                schema: "teammy",
                table: "user_reports",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "resolved_at",
                schema: "teammy",
                table: "user_reports",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "resolved_by",
                schema: "teammy",
                table: "user_reports",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "source",
                schema: "teammy",
                table: "user_reports",
                type: "nvarchar(8)",
                maxLength: 8,
                nullable: false,
                defaultValue: "user");

            migrationBuilder.AddColumn<Guid>(
                name: "target_user_id",
                schema: "teammy",
                table: "user_reports",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "banned_terms",
                schema: "teammy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    term = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    language = table.Column<string>(type: "nvarchar(2)", maxLength: 2, nullable: false),
                    severity = table.Column<string>(type: "nvarchar(5)", maxLength: 5, nullable: false),
                    is_active = table.Column<bool>(type: "bit", nullable: false),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_banned_terms", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "user_sanctions",
                schema: "teammy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    type = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    report_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    starts_at = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ends_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    revoked_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    revoked_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    revoke_reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_sanctions", x => x.id);
                    table.ForeignKey(
                        name: "FK_user_sanctions_user_reports_report_id",
                        column: x => x.report_id,
                        principalSchema: "teammy",
                        principalTable: "user_reports",
                        principalColumn: "report_id");
                    table.ForeignKey(
                        name: "FK_user_sanctions_users_user_id",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            // Giữ báo cáo cũ khi có dữ liệu trùng trước khi thêm ràng buộc mới.
            migrationBuilder.Sql("""
                WITH duplicates AS (
                    SELECT [source], ROW_NUMBER() OVER (PARTITION BY reporter_id, target_type, target_id ORDER BY created_at, report_id) AS position
                    FROM teammy.user_reports
                )
                UPDATE duplicates SET [source] = N'legacy' WHERE position > 1;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_reporter_id_target_type_target_id",
                schema: "teammy",
                table: "user_reports",
                columns: new[] { "reporter_id", "target_type", "target_id" },
                unique: true,
                filter: "[source] = N'user'");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_target_user_id_semester_id",
                schema: "teammy",
                table: "user_reports",
                columns: new[] { "target_user_id", "semester_id" });

            migrationBuilder.AddCheckConstraint(
                name: "ck_recruitment_posts_status",
                schema: "teammy",
                table: "recruitment_posts",
                sql: "[status] IN ('open','closed','expired','removed')");

            migrationBuilder.CreateIndex(
                name: "IX_banned_terms_term_language",
                schema: "teammy",
                table: "banned_terms",
                columns: new[] { "term", "language" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_sanctions_report_id",
                schema: "teammy",
                table: "user_sanctions",
                column: "report_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_sanctions_user_id_type_revoked_at_ends_at",
                schema: "teammy",
                table: "user_sanctions",
                columns: new[] { "user_id", "type", "revoked_at", "ends_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "banned_terms",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "user_sanctions",
                schema: "teammy");

            migrationBuilder.DropIndex(
                name: "IX_user_reports_reporter_id_target_type_target_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropIndex(
                name: "IX_user_reports_target_user_id_semester_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropCheckConstraint(
                name: "ck_recruitment_posts_status",
                schema: "teammy",
                table: "recruitment_posts");

            migrationBuilder.DropColumn(
                name: "content_snapshot",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "matched_terms",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "resolution",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "resolution_note",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "resolved_at",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "resolved_by",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "source",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropColumn(
                name: "target_user_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_reporter_id",
                schema: "teammy",
                table: "user_reports",
                column: "reporter_id");

            migrationBuilder.Sql("UPDATE teammy.recruitment_posts SET status = N'closed' WHERE status = N'removed';");
            migrationBuilder.AddCheckConstraint(
                name: "ck_recruitment_posts_status",
                schema: "teammy",
                table: "recruitment_posts",
                sql: "[status] IN ('open','closed','expired')");
        }
    }
}
