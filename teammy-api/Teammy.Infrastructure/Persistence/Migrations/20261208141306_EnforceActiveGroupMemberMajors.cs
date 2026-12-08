using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EnforceActiveGroupMemberMajors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE VIEW teammy.v_active_group_member_majors AS
                SELECT g.group_id, g.semester_id, m.user_id, g.major_id AS group_major, u.major_id AS student_major
                FROM teammy.group_members m
                JOIN teammy.groups g ON g.group_id = m.group_id
                JOIN teammy.semesters s ON s.semester_id = g.semester_id
                JOIN teammy.users u ON u.user_id = m.user_id
                WHERE s.is_active = 1 AND g.status <> 'closed' AND m.status IN ('member', 'leader')
                """);
            migrationBuilder.Sql("""
                ALTER TRIGGER teammy.trg_group_members_rules ON teammy.group_members AFTER INSERT, UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF (UPDATE(group_id) OR UPDATE(semester_id)) AND EXISTS (
                        SELECT 1 FROM inserted i JOIN teammy.groups g ON g.group_id = i.group_id
                        WHERE i.semester_id <> g.semester_id)
                        THROW 51001, N'Học kỳ của thành viên phải trùng với học kỳ của nhóm.', 1;

                    DECLARE @targets TABLE (group_id uniqueidentifier PRIMARY KEY);
                    INSERT @targets
                    SELECT DISTINCT i.group_id FROM inserted i
                    LEFT JOIN deleted d ON d.group_member_id = i.group_member_id
                    WHERE i.status IN ('member','leader') AND (d.group_member_id IS NULL
                        OR i.status <> d.status OR i.user_id <> d.user_id
                        OR i.group_id <> d.group_id OR i.semester_id <> d.semester_id);
                    IF NOT EXISTS (SELECT 1 FROM @targets) RETURN;

                    -- Chỉ nhận ngành khi cả người cũ và người mới có cùng một ngành.
                    ;WITH common_major AS (
                        SELECT v.group_id, MIN(v.student_major) AS major_id
                        FROM teammy.v_active_group_member_majors v WITH (HOLDLOCK)
                        JOIN @targets t ON t.group_id = v.group_id
                        WHERE v.group_major IS NULL
                        GROUP BY v.group_id
                        HAVING COUNT_BIG(*) = COUNT_BIG(v.student_major) AND COUNT(DISTINCT v.student_major) = 1
                    )
                    UPDATE g SET major_id = c.major_id
                    FROM teammy.groups g JOIN common_major c ON c.group_id = g.group_id
                    WHERE g.major_id IS NULL;

                    IF EXISTS (SELECT 1 FROM teammy.v_active_group_member_majors v WITH (HOLDLOCK)
                        JOIN @targets t ON t.group_id = v.group_id
                        WHERE v.student_major IS NULL OR v.group_major IS NULL OR v.student_major <> v.group_major)
                        THROW 51011, N'Mọi thành viên chính thức phải có cùng chuyên ngành với nhóm.', 1;
                END
                """);
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_users_active_group_major ON teammy.users AFTER UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF NOT UPDATE(major_id) RETURN;
                    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.user_id = i.user_id
                        JOIN teammy.v_active_group_member_majors v WITH (HOLDLOCK) ON v.user_id = i.user_id
                        WHERE i.major_id <> d.major_id OR (i.major_id IS NULL AND d.major_id IS NOT NULL)
                            OR (i.major_id IS NOT NULL AND d.major_id IS NULL))
                        THROW 51011, N'Không thể đổi chuyên ngành khi sinh viên đang ở trong nhóm của học kỳ đang hoạt động.', 1;
                END
                """);
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_groups_active_member_majors ON teammy.groups AFTER UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF NOT (UPDATE(major_id) OR UPDATE(status) OR UPDATE(semester_id)) RETURN;
                    IF UPDATE(semester_id) AND EXISTS (
                        SELECT 1 FROM inserted i JOIN deleted d ON d.group_id = i.group_id
                        JOIN teammy.group_members m WITH (HOLDLOCK) ON m.group_id = i.group_id
                        WHERE i.semester_id <> d.semester_id AND m.semester_id <> i.semester_id)
                        THROW 51001, N'Học kỳ của thành viên phải trùng với học kỳ của nhóm.', 1;
                    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.group_id = i.group_id
                        JOIN teammy.v_active_group_member_majors v WITH (HOLDLOCK) ON v.group_id = i.group_id
                        WHERE (i.major_id <> d.major_id OR (i.major_id IS NULL AND d.major_id IS NOT NULL)
                            OR (i.major_id IS NOT NULL AND d.major_id IS NULL)
                            OR d.status = 'closed' OR i.semester_id <> d.semester_id)
                        AND (v.student_major IS NULL OR v.group_major IS NULL OR v.student_major <> v.group_major))
                        THROW 51011, N'Chuyên ngành của nhóm không khớp với thành viên chính thức.', 1;
                END
                """);
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_semesters_active_member_majors ON teammy.semesters AFTER UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF NOT UPDATE(is_active) RETURN;
                    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.semester_id = i.semester_id
                        JOIN teammy.v_active_group_member_majors v WITH (HOLDLOCK) ON v.semester_id = i.semester_id
                        WHERE d.is_active = 0 AND i.is_active = 1
                        AND (v.student_major IS NULL OR v.group_major IS NULL OR v.student_major <> v.group_major))
                        THROW 51011, N'Cần đối soát chuyên ngành của thành viên trước khi kích hoạt học kỳ.', 1;
                END
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER teammy.trg_semesters_active_member_majors;
                DROP TRIGGER teammy.trg_groups_active_member_majors;
                DROP TRIGGER teammy.trg_users_active_group_major;
                """);
            migrationBuilder.Sql("""
                ALTER TRIGGER teammy.trg_group_members_rules ON teammy.group_members AFTER INSERT, UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF (UPDATE(group_id) OR UPDATE(semester_id)) AND EXISTS (
                        SELECT 1 FROM inserted i JOIN teammy.groups g ON g.group_id = i.group_id
                        WHERE i.semester_id <> g.semester_id)
                        THROW 51001, N'Học kỳ của thành viên phải trùng với học kỳ của nhóm.', 1;
                    IF EXISTS (SELECT 1 FROM deleted) RETURN;
                    UPDATE g SET major_id = u.major_id
                    FROM teammy.groups g JOIN inserted i ON i.group_id = g.group_id
                    JOIN teammy.users u ON u.user_id = i.user_id
                    WHERE g.major_id IS NULL AND u.major_id IS NOT NULL;
                    IF EXISTS (SELECT 1 FROM inserted i JOIN teammy.groups g ON g.group_id = i.group_id
                        JOIN teammy.users u ON u.user_id = i.user_id WHERE g.major_id <> u.major_id)
                        THROW 51002, N'Chuyên ngành của sinh viên phải trùng với chuyên ngành của nhóm.', 1;
                END
                """);
            migrationBuilder.Sql("DROP VIEW teammy.v_active_group_member_majors;");
        }
    }
}
