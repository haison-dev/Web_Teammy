using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTaskCompletedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "completed_at",
                schema: "teammy",
                table: "tasks",
                type: "datetime2",
                nullable: true);

            // Công việc đang ở cột hoàn thành: lấy lần cập nhật cuối làm thời điểm hoàn thành.
            migrationBuilder.Sql("""
                UPDATE t SET t.completed_at = t.updated_at
                FROM teammy.tasks t
                JOIN teammy.columns c ON c.column_id = t.column_id
                WHERE c.is_done = 1 AND t.completed_at IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "completed_at",
                schema: "teammy",
                table: "tasks");
        }
    }
}
