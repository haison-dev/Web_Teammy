using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddStudentAnnouncementScope : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_announcements_scope",
                schema: "teammy",
                table: "announcements");

            migrationBuilder.AddCheckConstraint(
                name: "ck_announcements_scope",
                schema: "teammy",
                table: "announcements",
                sql: "[scope] IN ('global','semester','role','group','groups_without_topic','groups_understaffed','students_without_group','students')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_announcements_scope",
                schema: "teammy",
                table: "announcements");

            migrationBuilder.AddCheckConstraint(
                name: "ck_announcements_scope",
                schema: "teammy",
                table: "announcements",
                sql: "[scope] IN ('global','semester','role','group','groups_without_topic','groups_understaffed','students_without_group')");
        }
    }
}
