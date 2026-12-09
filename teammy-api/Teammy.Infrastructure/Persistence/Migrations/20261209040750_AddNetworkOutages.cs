using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNetworkOutages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "network_outages",
                schema: "teammy",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    outage_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    disconnected_at = table.Column<DateTime>(type: "datetime2", nullable: false),
                    reconnected_at = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("network_outages_pkey", x => new { x.user_id, x.outage_id });
                    table.CheckConstraint("ck_network_outages_interval", "[reconnected_at] >= [disconnected_at]");
                    table.ForeignKey(
                        name: "FK_network_outages_users_user_id",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "network_outages",
                schema: "teammy");
        }
    }
}
