using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RestrictNonemptyColumnDeletion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "tasks_column_id_fkey",
                schema: "teammy",
                table: "tasks");

            migrationBuilder.AddForeignKey(
                name: "tasks_column_id_fkey",
                schema: "teammy",
                table: "tasks",
                column: "column_id",
                principalSchema: "teammy",
                principalTable: "columns",
                principalColumn: "column_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "tasks_column_id_fkey",
                schema: "teammy",
                table: "tasks");

            migrationBuilder.AddForeignKey(
                name: "tasks_column_id_fkey",
                schema: "teammy",
                table: "tasks",
                column: "column_id",
                principalSchema: "teammy",
                principalTable: "columns",
                principalColumn: "column_id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
