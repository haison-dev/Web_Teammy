using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMentorMeetings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "meeting_bookings",
                schema: "teammy",
                columns: table => new
                {
                    booking_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    start_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    end_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    topic = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "pending"),
                    meeting_type = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    location = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    meeting_link = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("meeting_bookings_pkey", x => x.booking_id);
                    table.CheckConstraint("ck_meeting_bookings_status", "[status] IN ('pending','confirmed','rejected','cancelled')");
                    table.CheckConstraint("ck_meeting_bookings_type", "[meeting_type] IN ('in_person','online')");
                    table.ForeignKey(
                        name: "meeting_bookings_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "meeting_bookings_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "mentor_availability",
                schema: "teammy",
                columns: table => new
                {
                    availability_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    start_utc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("mentor_availability_pkey", x => x.availability_id);
                    table.ForeignKey(
                        name: "mentor_availability_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateIndex(
                name: "ix_meeting_bookings_group",
                schema: "teammy",
                table: "meeting_bookings",
                columns: new[] { "group_id", "start_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_meeting_bookings_mentor",
                schema: "teammy",
                table: "meeting_bookings",
                columns: new[] { "mentor_id", "start_utc" });

            migrationBuilder.CreateIndex(
                name: "ux_meeting_bookings_active_slot",
                schema: "teammy",
                table: "meeting_bookings",
                columns: new[] { "mentor_id", "start_utc" },
                unique: true,
                filter: "[status] IN ('pending','confirmed')");

            migrationBuilder.CreateIndex(
                name: "ux_mentor_availability_start",
                schema: "teammy",
                table: "mentor_availability",
                columns: new[] { "mentor_id", "start_utc" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "meeting_bookings",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "mentor_availability",
                schema: "teammy");
        }
    }
}
