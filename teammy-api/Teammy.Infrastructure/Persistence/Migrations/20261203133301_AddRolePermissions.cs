using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddRolePermissions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "permissions",
                schema: "teammy",
                columns: table => new
                {
                    permission_key = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    module = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    is_locked_for_admin = table.Column<bool>(type: "bit", nullable: false),
                    is_deprecated = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("permissions_pkey", x => x.permission_key);
                });

            migrationBuilder.CreateTable(
                name: "role_permissions",
                schema: "teammy",
                columns: table => new
                {
                    role_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    permission_key = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("role_permissions_pkey", x => new { x.role_id, x.permission_key });
                    table.ForeignKey(
                        name: "role_permissions_permission_key_fkey",
                        column: x => x.permission_key,
                        principalSchema: "teammy",
                        principalTable: "permissions",
                        principalColumn: "permission_key",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "role_permissions_role_id_fkey",
                        column: x => x.role_id,
                        principalSchema: "teammy",
                        principalTable: "roles",
                        principalColumn: "role_id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Mỗi tài khoản đúng một vai trò: nếu dữ liệu cũ có nhiều vai trò thì giữ vai trò cao nhất.
            migrationBuilder.Sql(@"
                WITH ranked AS (
                    SELECT ur.user_role_id,
                           ROW_NUMBER() OVER (
                               PARTITION BY ur.user_id
                               ORDER BY CASE r.name WHEN 'admin' THEN 0 WHEN 'moderator' THEN 1 WHEN 'mentor' THEN 2 ELSE 3 END) AS rn
                    FROM teammy.user_roles ur
                    JOIN teammy.roles r ON r.role_id = ur.role_id)
                DELETE FROM teammy.user_roles WHERE user_role_id IN (SELECT user_role_id FROM ranked WHERE rn > 1);");

            migrationBuilder.CreateIndex(
                name: "ux_user_roles_single_role",
                schema: "teammy",
                table: "user_roles",
                column: "user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_role_permissions_permission_key",
                schema: "teammy",
                table: "role_permissions",
                column: "permission_key");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "role_permissions",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "permissions",
                schema: "teammy");

            migrationBuilder.DropIndex(
                name: "ux_user_roles_single_role",
                schema: "teammy",
                table: "user_roles");
        }
    }
}
