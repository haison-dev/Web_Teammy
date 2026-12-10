using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDeliverables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "deliverable_requirements",
                schema: "teammy",
                columns: table => new
                {
                    requirement_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    milestone_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    kind = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    due_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    allow_resubmit = table.Column<bool>(type: "bit", nullable: false),
                    sort_order = table.Column<int>(type: "int", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("deliverable_requirements_pkey", x => x.requirement_id);
                    table.CheckConstraint("ck_deliverable_requirements_kind", "[kind] IN ('file','link','any')");
                    table.ForeignKey(
                        name: "deliverable_requirements_milestone_id_fkey",
                        column: x => x.milestone_id,
                        principalSchema: "teammy",
                        principalTable: "schedule_milestones",
                        principalColumn: "milestone_id");
                });

            migrationBuilder.CreateTable(
                name: "deliverable_submissions",
                schema: "teammy",
                columns: table => new
                {
                    submission_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    requirement_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    version = table.Column<int>(type: "int", nullable: false),
                    submitted_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    submitted_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    link_url = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    note = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("deliverable_submissions_pkey", x => x.submission_id);
                    table.ForeignKey(
                        name: "deliverable_submissions_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id");
                    table.ForeignKey(
                        name: "deliverable_submissions_requirement_id_fkey",
                        column: x => x.requirement_id,
                        principalSchema: "teammy",
                        principalTable: "deliverable_requirements",
                        principalColumn: "requirement_id");
                    table.ForeignKey(
                        name: "deliverable_submissions_submitted_by_fkey",
                        column: x => x.submitted_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "deliverable_files",
                schema: "teammy",
                columns: table => new
                {
                    file_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    submission_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    storage_key = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    size_bytes = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("deliverable_files_pkey", x => x.file_id);
                    table.ForeignKey(
                        name: "deliverable_files_submission_id_fkey",
                        column: x => x.submission_id,
                        principalSchema: "teammy",
                        principalTable: "deliverable_submissions",
                        principalColumn: "submission_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_deliverable_files_submission",
                schema: "teammy",
                table: "deliverable_files",
                column: "submission_id");

            migrationBuilder.CreateIndex(
                name: "ux_deliverable_requirements_name",
                schema: "teammy",
                table: "deliverable_requirements",
                columns: new[] { "milestone_id", "name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_deliverable_submissions_group",
                schema: "teammy",
                table: "deliverable_submissions",
                column: "group_id");

            migrationBuilder.CreateIndex(
                name: "IX_deliverable_submissions_submitted_by",
                schema: "teammy",
                table: "deliverable_submissions",
                column: "submitted_by");

            migrationBuilder.CreateIndex(
                name: "ux_deliverable_submissions_version",
                schema: "teammy",
                table: "deliverable_submissions",
                columns: new[] { "requirement_id", "group_id", "version" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "deliverable_files",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "deliverable_submissions",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "deliverable_requirements",
                schema: "teammy");
        }
    }
}
