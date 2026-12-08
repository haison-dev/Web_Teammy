using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AlignSemesterPolicyGroupSize : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM teammy.semester_policy
                           WHERE desired_group_size_min < 1 OR desired_group_size_max < desired_group_size_min)
                    THROW 51009, N'DB-09: Cần đối soát khoảng sĩ số không hợp lệ trước khi nâng cấp.', 1;
                """);

            migrationBuilder.DropCheckConstraint(
                name: "ck_semester_policy_size",
                schema: "teammy",
                table: "semester_policy");

            migrationBuilder.AlterColumn<int>(
                name: "desired_group_size_min",
                schema: "teammy",
                table: "semester_policy",
                type: "int",
                nullable: false,
                defaultValue: 3,
                oldClrType: typeof(int),
                oldType: "int",
                oldDefaultValue: 4);

            migrationBuilder.AlterColumn<int>(
                name: "desired_group_size_max",
                schema: "teammy",
                table: "semester_policy",
                type: "int",
                nullable: false,
                defaultValue: 5,
                oldClrType: typeof(int),
                oldType: "int",
                oldDefaultValue: 6);

            migrationBuilder.AddCheckConstraint(
                name: "ck_semester_policy_size",
                schema: "teammy",
                table: "semester_policy",
                sql: "[desired_group_size_min] > 0 AND [desired_group_size_max] >= [desired_group_size_min]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM teammy.semester_policy WHERE desired_group_size_max < 2)
                    THROW 51009, N'DB-09: Còn học kỳ cấu hình 1–1. Cần đối soát trước khi quay về ràng buộc cũ.', 1;
                """);

            migrationBuilder.DropCheckConstraint(
                name: "ck_semester_policy_size",
                schema: "teammy",
                table: "semester_policy");

            migrationBuilder.AlterColumn<int>(
                name: "desired_group_size_min",
                schema: "teammy",
                table: "semester_policy",
                type: "int",
                nullable: false,
                defaultValue: 4,
                oldClrType: typeof(int),
                oldType: "int",
                oldDefaultValue: 3);

            migrationBuilder.AlterColumn<int>(
                name: "desired_group_size_max",
                schema: "teammy",
                table: "semester_policy",
                type: "int",
                nullable: false,
                defaultValue: 6,
                oldClrType: typeof(int),
                oldType: "int",
                oldDefaultValue: 5);

            migrationBuilder.AddCheckConstraint(
                name: "ck_semester_policy_size",
                schema: "teammy",
                table: "semester_policy",
                sql: "[desired_group_size_min] > 0 AND [desired_group_size_max] >= 2");
        }
    }
}
