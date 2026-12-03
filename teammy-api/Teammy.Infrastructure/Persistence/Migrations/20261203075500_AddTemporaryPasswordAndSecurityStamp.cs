using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTemporaryPasswordAndSecurityStamp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "must_change_password",
                schema: "teammy",
                table: "users",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "password_changed_at",
                schema: "teammy",
                table: "users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "security_stamp",
                schema: "teammy",
                table: "users",
                type: "uniqueidentifier",
                nullable: false,
                defaultValueSql: "(NEWID())");

            migrationBuilder.AddColumn<DateTime>(
                name: "temp_password_expires_at",
                schema: "teammy",
                table: "users",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "must_change_password",
                schema: "teammy",
                table: "users");

            migrationBuilder.DropColumn(
                name: "password_changed_at",
                schema: "teammy",
                table: "users");

            migrationBuilder.DropColumn(
                name: "security_stamp",
                schema: "teammy",
                table: "users");

            migrationBuilder.DropColumn(
                name: "temp_password_expires_at",
                schema: "teammy",
                table: "users");
        }
    }
}
