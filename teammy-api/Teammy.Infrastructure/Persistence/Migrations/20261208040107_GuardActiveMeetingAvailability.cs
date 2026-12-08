using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class GuardActiveMeetingAvailability : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "active_start_utc",
                schema: "teammy",
                table: "meeting_bookings",
                type: "datetime2",
                nullable: true,
                computedColumnSql: "CASE WHEN [status] IN ('pending','confirmed') THEN [start_utc] END",
                stored: true);

            // Chỉ booking pending/confirmed có khóa đầy đủ. Booking lịch sử vẫn độc lập với giờ rảnh.
            migrationBuilder.Sql("""
                ALTER TABLE teammy.meeting_bookings WITH NOCHECK
                    ADD CONSTRAINT fk_meeting_bookings_active_availability
                    FOREIGN KEY (mentor_id, active_start_utc)
                    REFERENCES teammy.mentor_availability (mentor_id, start_utc);

                DECLARE @missing bigint = (
                    SELECT COUNT_BIG(*) FROM teammy.meeting_bookings AS b
                    WHERE b.active_start_utc IS NOT NULL AND NOT EXISTS (
                        SELECT 1 FROM teammy.mentor_availability AS a
                        WHERE a.mentor_id = b.mentor_id AND a.start_utc = b.active_start_utc
                    )
                );
                RAISERROR (N'DB-06: %I64d active bookings missing availability.', 10, 1, @missing) WITH NOWAIT;

                IF @missing = 0
                    ALTER TABLE teammy.meeting_bookings WITH CHECK
                        CHECK CONSTRAINT fk_meeting_bookings_active_availability;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_meeting_bookings_active_availability",
                schema: "teammy",
                table: "meeting_bookings");

            migrationBuilder.DropColumn(
                name: "active_start_utc",
                schema: "teammy",
                table: "meeting_bookings");
        }
    }
}
