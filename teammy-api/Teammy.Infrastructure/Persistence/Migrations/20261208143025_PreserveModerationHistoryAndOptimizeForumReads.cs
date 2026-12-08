using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PreserveModerationHistoryAndOptimizeForumReads : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (
                    SELECT 1 FROM (
                        SELECT target_user_id AS id FROM teammy.user_reports
                        UNION ALL SELECT target_id FROM teammy.user_reports WHERE target_type = 'user'
                        UNION ALL SELECT resolved_by FROM teammy.user_reports
                        UNION ALL SELECT created_by FROM teammy.user_sanctions
                        UNION ALL SELECT revoked_by FROM teammy.user_sanctions
                        UNION ALL SELECT created_by FROM teammy.banned_terms
                    ) history
                    WHERE id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teammy.users u WHERE u.user_id = history.id))
                    THROW 51012, N'DB-12: Cần đối soát tài khoản được tham chiếu trong lịch sử kiểm duyệt.', 1;
                """);
            migrationBuilder.Sql("""
                CREATE VIEW teammy.v_recruitment_post_status AS
                SELECT p.post_id, p.semester_id, p.post_type, p.group_id, p.user_id, p.major_id, p.title,
                       p.description, p.position_needed, p.required_skills, p.required_skill_specs,
                       p.application_deadline, p.created_at, p.updated_at,
                       CASE WHEN p.status = 'open' AND (p.application_deadline <= SYSUTCDATETIME()
                                OR sp.team_self_select_end < CONVERT(date, SYSUTCDATETIME()))
                            THEN N'expired' ELSE p.status END AS status
                FROM teammy.recruitment_posts p LEFT JOIN teammy.semester_policy sp ON sp.semester_id = p.semester_id;
                """);
            migrationBuilder.Sql("""
                CREATE VIEW teammy.v_candidate_status AS
                SELECT c.candidate_id, c.post_id, c.applicant_group_id, c.applicant_user_id, c.applied_by_user_id,
                       c.message, c.created_at, c.updated_at,
                       CASE WHEN c.status = 'pending' AND sp.team_self_select_end < CONVERT(date, SYSUTCDATETIME())
                            THEN N'expired' ELSE c.status END AS status
                FROM teammy.candidates c JOIN teammy.recruitment_posts p ON p.post_id = c.post_id
                LEFT JOIN teammy.semester_policy sp ON sp.semester_id = p.semester_id;
                """);
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_posts_clear_report_snapshots ON teammy.recruitment_posts AFTER UPDATE, DELETE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF EXISTS (SELECT 1 FROM inserted) AND NOT UPDATE(status) RETURN;
                    UPDATE r SET content_snapshot = NULL
                    FROM teammy.user_reports r JOIN deleted d ON d.post_id = r.target_id
                    LEFT JOIN inserted i ON i.post_id = d.post_id
                    WHERE r.target_type = 'post' AND r.content_snapshot IS NOT NULL
                      AND (i.post_id IS NULL OR i.status = 'removed');
                END
                """);
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_reports_clear_deleted_post_snapshot ON teammy.user_reports AFTER INSERT, UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF NOT (UPDATE(content_snapshot) OR UPDATE(target_type) OR UPDATE(target_id)) RETURN;
                    UPDATE r SET content_snapshot = NULL
                    FROM teammy.user_reports r JOIN inserted i ON i.report_id = r.report_id
                    WHERE i.target_type = 'post' AND i.content_snapshot IS NOT NULL AND NOT EXISTS (
                        SELECT 1 FROM teammy.recruitment_posts p WITH (HOLDLOCK)
                        WHERE p.post_id = i.target_id AND p.status <> 'removed');
                END
                """);
            migrationBuilder.Sql("""
                UPDATE r SET content_snapshot = NULL FROM teammy.user_reports r
                WHERE r.target_type = 'post' AND r.content_snapshot IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM teammy.recruitment_posts p WHERE p.post_id = r.target_id AND p.status <> 'removed');
                """);
            migrationBuilder.AddColumn<Guid>(
                name: "reported_user_id",
                schema: "teammy",
                table: "user_reports",
                type: "uniqueidentifier",
                nullable: true,
                computedColumnSql: "CASE WHEN [target_type] = N'user' THEN [target_id] END",
                stored: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_sanctions_created_by",
                schema: "teammy",
                table: "user_sanctions",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_user_sanctions_revoked_by",
                schema: "teammy",
                table: "user_sanctions",
                column: "revoked_by");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_reported_user_id",
                schema: "teammy",
                table: "user_reports",
                column: "reported_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_resolved_by",
                schema: "teammy",
                table: "user_reports",
                column: "resolved_by");

            migrationBuilder.CreateIndex(
                name: "ix_group_members_group_status_joined",
                schema: "teammy",
                table: "group_members",
                columns: new[] { "group_id", "status", "joined_at", "group_member_id" },
                descending: new[] { false, true, false, false })
                .Annotation("SqlServer:Include", new[] { "user_id" });

            migrationBuilder.CreateIndex(
                name: "IX_banned_terms_created_by",
                schema: "teammy",
                table: "banned_terms",
                column: "created_by");

            migrationBuilder.AddForeignKey(
                name: "FK_banned_terms_users_created_by",
                schema: "teammy",
                table: "banned_terms",
                column: "created_by",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_user_reports_users_reported_user_id",
                schema: "teammy",
                table: "user_reports",
                column: "reported_user_id",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_user_reports_users_resolved_by",
                schema: "teammy",
                table: "user_reports",
                column: "resolved_by",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_user_reports_users_target_user_id",
                schema: "teammy",
                table: "user_reports",
                column: "target_user_id",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_user_sanctions_users_created_by",
                schema: "teammy",
                table: "user_sanctions",
                column: "created_by",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_user_sanctions_users_revoked_by",
                schema: "teammy",
                table: "user_sanctions",
                column: "revoked_by",
                principalSchema: "teammy",
                principalTable: "users",
                principalColumn: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER teammy.trg_reports_clear_deleted_post_snapshot, teammy.trg_posts_clear_report_snapshots;
                DROP VIEW teammy.v_candidate_status, teammy.v_recruitment_post_status;
                """);
            migrationBuilder.DropForeignKey(
                name: "FK_banned_terms_users_created_by",
                schema: "teammy",
                table: "banned_terms");

            migrationBuilder.DropForeignKey(
                name: "FK_user_reports_users_reported_user_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropForeignKey(
                name: "FK_user_reports_users_resolved_by",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropForeignKey(
                name: "FK_user_reports_users_target_user_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropForeignKey(
                name: "FK_user_sanctions_users_created_by",
                schema: "teammy",
                table: "user_sanctions");

            migrationBuilder.DropForeignKey(
                name: "FK_user_sanctions_users_revoked_by",
                schema: "teammy",
                table: "user_sanctions");

            migrationBuilder.DropIndex(
                name: "IX_user_sanctions_created_by",
                schema: "teammy",
                table: "user_sanctions");

            migrationBuilder.DropIndex(
                name: "IX_user_sanctions_revoked_by",
                schema: "teammy",
                table: "user_sanctions");

            migrationBuilder.DropIndex(
                name: "IX_user_reports_reported_user_id",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropIndex(
                name: "IX_user_reports_resolved_by",
                schema: "teammy",
                table: "user_reports");

            migrationBuilder.DropIndex(
                name: "ix_group_members_group_status_joined",
                schema: "teammy",
                table: "group_members");

            migrationBuilder.DropIndex(
                name: "IX_banned_terms_created_by",
                schema: "teammy",
                table: "banned_terms");

            migrationBuilder.DropColumn(
                name: "reported_user_id",
                schema: "teammy",
                table: "user_reports");
        }
    }
}
