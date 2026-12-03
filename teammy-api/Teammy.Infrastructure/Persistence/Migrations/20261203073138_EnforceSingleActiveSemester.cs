using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EnforceSingleActiveSemester : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF (SELECT COUNT(*) FROM teammy.semesters WHERE is_active = 1) > 1
                    THROW 51021, N'Chỉ được giữ một học kỳ đang hoạt động trước khi áp dụng migration.', 1;
                """);

            migrationBuilder.CreateIndex(
                name: "ux_semesters_single_active",
                schema: "teammy",
                table: "semesters",
                column: "is_active",
                unique: true,
                filter: "[is_active] = 1");

            UpdateStudentsPool(migrationBuilder, activeOnly: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            UpdateStudentsPool(migrationBuilder, activeOnly: false);

            migrationBuilder.DropIndex(
                name: "ux_semesters_single_active",
                schema: "teammy",
                table: "semesters");
        }

        private static void UpdateStudentsPool(MigrationBuilder migrationBuilder, bool activeOnly)
        {
            var activeFilter = activeOnly ? "u.is_active = 1 AND " : "";
            migrationBuilder.Sql($$"""
                ALTER VIEW teammy.vw_students_pool AS
                SELECT
                    u.user_id,
                    u.display_name,
                    u.major_id,
                    ss.semester_id,
                    u.gpa,
                    u.desired_position_id,
                    p.position_name AS desired_position_name,
                    -- Kỹ năng lưu dạng danh sách hoặc chuỗi được chuẩn hóa thành {"skill_tags": [...]}.
                    CASE
                        WHEN LEFT(LTRIM(u.skills), 1) = N'[' THEN CONCAT(N'{"skill_tags":', u.skills, N'}')
                        WHEN LEFT(LTRIM(u.skills), 1) = N'"' THEN CONCAT(N'{"skill_tags":[', u.skills, N']}')
                        ELSE u.skills
                    END AS skills,
                    CASE WHEN ISJSON(u.skills) = 1 THEN COALESCE(
                        JSON_VALUE(u.skills, '$.primary_role'),
                        JSON_VALUE(u.skills, '$.primaryRole'),
                        JSON_VALUE(u.skills, '$.primary'))
                    END AS primary_role,
                    u.skills_completed
                FROM teammy.users u
                JOIN teammy.user_roles ur ON ur.user_id = u.user_id
                JOIN teammy.roles r ON r.role_id = ur.role_id AND r.name = N'student'
                JOIN teammy.student_semesters ss ON ss.user_id = u.user_id AND ss.is_current = 1
                LEFT JOIN teammy.position_list p ON p.position_id = u.desired_position_id
                WHERE {{activeFilter}}NOT EXISTS (
                    SELECT 1 FROM teammy.group_members gm
                    WHERE gm.user_id = u.user_id
                      AND gm.semester_id = ss.semester_id
                      AND gm.status IN (N'pending', N'member', N'leader'));
                """);
        }
    }
}
