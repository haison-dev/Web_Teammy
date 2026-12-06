using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReplaceFeedbackWithMentorRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Giữ nguyên phản hồi cũ để tra cứu. Bản lưu độc lập với vòng đời của nhóm và người dùng.
            migrationBuilder.Sql("""
                EXEC(N'
                    SELECT feedback_id, acknowledged_by, group_id, mentor_id, semester_id,
                           acknowledged_at, acknowledged_note, blockers, category, created_at,
                           details, next_steps, rating, status, summary, updated_at
                    INTO [teammy].[group_feedback_archive]
                    FROM [teammy].[group_feedback] WITH (TABLOCKX, HOLDLOCK);
                ');
                """);

            migrationBuilder.DropTable(
                name: "group_feedback",
                schema: "teammy");

            migrationBuilder.CreateTable(
                name: "mentor_requests",
                schema: "teammy",
                columns: table => new
                {
                    request_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    description = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: true),
                    due_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "open"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("mentor_requests_pkey", x => x.request_id);
                    table.CheckConstraint("ck_mentor_requests_status", "[status] IN ('open','submitted','changes_requested','approved','cancelled')");
                    table.ForeignKey(
                        name: "mentor_requests_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "mentor_requests_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "request_submissions",
                schema: "teammy",
                columns: table => new
                {
                    submission_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    request_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    version = table.Column<int>(type: "int", nullable: false),
                    submitted_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    note = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    link_url = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    submitted_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    decision = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    review_comment = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: true),
                    rating = table.Column<int>(type: "int", nullable: true),
                    reviewed_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    reviewed_at = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("request_submissions_pkey", x => x.submission_id);
                    table.CheckConstraint("ck_request_submissions_decision", "[decision] IS NULL OR [decision] IN ('approved','changes_requested')");
                    table.ForeignKey(
                        name: "request_submissions_request_id_fkey",
                        column: x => x.request_id,
                        principalSchema: "teammy",
                        principalTable: "mentor_requests",
                        principalColumn: "request_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "request_submissions_reviewed_by_fkey",
                        column: x => x.reviewed_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "request_submissions_submitted_by_fkey",
                        column: x => x.submitted_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "request_submission_files",
                schema: "teammy",
                columns: table => new
                {
                    file_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    submission_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    storage_key = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    file_size = table.Column<long>(type: "bigint", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("request_submission_files_pkey", x => x.file_id);
                    table.ForeignKey(
                        name: "request_submission_files_submission_id_fkey",
                        column: x => x.submission_id,
                        principalSchema: "teammy",
                        principalTable: "request_submissions",
                        principalColumn: "submission_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_mentor_requests_group",
                schema: "teammy",
                table: "mentor_requests",
                columns: new[] { "group_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_mentor_requests_mentor",
                schema: "teammy",
                table: "mentor_requests",
                columns: new[] { "mentor_id", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_request_submission_files_submission",
                schema: "teammy",
                table: "request_submission_files",
                column: "submission_id");

            migrationBuilder.CreateIndex(
                name: "IX_request_submissions_reviewed_by",
                schema: "teammy",
                table: "request_submissions",
                column: "reviewed_by");

            migrationBuilder.CreateIndex(
                name: "IX_request_submissions_submitted_by",
                schema: "teammy",
                table: "request_submissions",
                column: "submitted_by");

            migrationBuilder.CreateIndex(
                name: "ux_request_submissions_version",
                schema: "teammy",
                table: "request_submissions",
                columns: new[] { "request_id", "version" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "request_submission_files",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "request_submissions",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "mentor_requests",
                schema: "teammy");

            migrationBuilder.CreateTable(
                name: "group_feedback",
                schema: "teammy",
                columns: table => new
                {
                    feedback_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    acknowledged_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    acknowledged_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    acknowledged_note = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    blockers = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    category = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    details = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    next_steps = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    rating = table.Column<int>(type: "int", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "submitted"),
                    summary = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("group_feedback_pkey", x => x.feedback_id);
                    table.CheckConstraint("ck_group_feedback_status", "[status] IN ('submitted','acknowledged','follow_up_requested','resolved')");
                    table.ForeignKey(
                        name: "group_feedback_acknowledged_by_fkey",
                        column: x => x.acknowledged_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "group_feedback_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "group_feedback_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "group_feedback_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_group_feedback_acknowledged_by",
                schema: "teammy",
                table: "group_feedback",
                column: "acknowledged_by");

            migrationBuilder.CreateIndex(
                name: "ix_group_feedback_group",
                schema: "teammy",
                table: "group_feedback",
                columns: new[] { "group_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_group_feedback_mentor",
                schema: "teammy",
                table: "group_feedback",
                columns: new[] { "mentor_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_group_feedback_semester_id",
                schema: "teammy",
                table: "group_feedback",
                column: "semester_id");

            // Cơ sở dữ liệu từng chạy bản migration cũ có thể chưa có bảng lưu trữ.
            migrationBuilder.Sql("""
                IF OBJECT_ID(N'[teammy].[group_feedback_archive]', N'U') IS NOT NULL
                    EXEC(N'
                        INSERT INTO [teammy].[group_feedback] (
                            feedback_id, acknowledged_by, group_id, mentor_id, semester_id,
                            acknowledged_at, acknowledged_note, blockers, category, created_at,
                            details, next_steps, rating, status, summary, updated_at
                        )
                        SELECT feedback_id, acknowledged_by, group_id, mentor_id, semester_id,
                               acknowledged_at, acknowledged_note, blockers, category, created_at,
                               details, next_steps, rating, status, summary, updated_at
                        FROM [teammy].[group_feedback_archive];
                        DROP TABLE [teammy].[group_feedback_archive];
                    ');
                """);
        }
    }
}
