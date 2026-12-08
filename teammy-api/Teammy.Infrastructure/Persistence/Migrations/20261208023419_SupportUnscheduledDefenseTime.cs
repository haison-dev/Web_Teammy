using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SupportUnscheduledDefenseTime : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "is_time_tbd",
                schema: "teammy",
                table: "schedule_sessions",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "is_time_tbd",
                schema: "teammy",
                table: "schedule_sessions");
        }
    }
}
