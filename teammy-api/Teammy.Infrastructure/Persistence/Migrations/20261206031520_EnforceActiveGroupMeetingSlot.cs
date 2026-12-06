using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EnforceActiveGroupMeetingSlot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Giữ lịch đã xác nhận trước, rồi ưu tiên lịch được tạo sớm nhất. Giữ các dòng trùng trong lịch sử.
            migrationBuilder.Sql("""
                WITH ranked_bookings AS (
                    SELECT status, updated_at,
                           ROW_NUMBER() OVER (
                               PARTITION BY group_id, start_utc
                               ORDER BY CASE WHEN status = 'confirmed' THEN 0 ELSE 1 END, created_at, booking_id
                           ) AS slot_rank
                    FROM [teammy].[meeting_bookings] WITH (TABLOCKX, HOLDLOCK)
                    WHERE status IN ('pending', 'confirmed')
                )
                UPDATE ranked_bookings
                SET status = 'cancelled', updated_at = SYSUTCDATETIME()
                WHERE slot_rank > 1;
                """);

            migrationBuilder.CreateIndex(
                name: "ux_meeting_bookings_active_group_slot",
                schema: "teammy",
                table: "meeting_bookings",
                columns: new[] { "group_id", "start_utc" },
                unique: true,
                filter: "[status] IN ('pending','confirmed')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_meeting_bookings_active_group_slot",
                schema: "teammy",
                table: "meeting_bookings");
        }
    }
}
