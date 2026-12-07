using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddProjectSchedule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "schedule_milestones",
                schema: "teammy",
                columns: table => new
                {
                    milestone_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    kind = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    sort_order = table.Column<int>(type: "int", nullable: false),
                    description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    start_date = table.Column<DateOnly>(type: "date", nullable: false),
                    end_date = table.Column<DateOnly>(type: "date", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("schedule_milestones_pkey", x => x.milestone_id);
                    table.CheckConstraint("ck_schedule_milestones_dates", "[end_date] >= [start_date]");
                    table.CheckConstraint("ck_schedule_milestones_kind", "[kind] IN ('review','defense')");
                    table.ForeignKey(
                        name: "schedule_milestones_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateTable(
                name: "schedule_sessions",
                schema: "teammy",
                columns: table => new
                {
                    session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    milestone_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    start_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    end_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    room = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("schedule_sessions_pkey", x => x.session_id);
                    table.CheckConstraint("ck_schedule_sessions_time", "[end_utc] > [start_utc]");
                    table.ForeignKey(
                        name: "schedule_sessions_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "schedule_sessions_milestone_id_fkey",
                        column: x => x.milestone_id,
                        principalSchema: "teammy",
                        principalTable: "schedule_milestones",
                        principalColumn: "milestone_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "schedule_session_lecturers",
                schema: "teammy",
                columns: table => new
                {
                    session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    lecturer_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("schedule_session_lecturers_pkey", x => new { x.session_id, x.lecturer_id });
                    table.ForeignKey(
                        name: "schedule_session_lecturers_lecturer_id_fkey",
                        column: x => x.lecturer_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "schedule_session_lecturers_session_id_fkey",
                        column: x => x.session_id,
                        principalSchema: "teammy",
                        principalTable: "schedule_sessions",
                        principalColumn: "session_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ux_schedule_milestones_semester_name",
                schema: "teammy",
                table: "schedule_milestones",
                columns: new[] { "semester_id", "name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_schedule_session_lecturers_lecturer",
                schema: "teammy",
                table: "schedule_session_lecturers",
                column: "lecturer_id");

            migrationBuilder.CreateIndex(
                name: "ix_schedule_sessions_group",
                schema: "teammy",
                table: "schedule_sessions",
                columns: new[] { "group_id", "start_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_schedule_sessions_milestone",
                schema: "teammy",
                table: "schedule_sessions",
                columns: new[] { "milestone_id", "start_utc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "schedule_session_lecturers",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "schedule_sessions",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "schedule_milestones",
                schema: "teammy");
        }
    }
}
