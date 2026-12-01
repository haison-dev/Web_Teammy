using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Các đối tượng EF Core không tự sinh được từ model: view danh sách sinh viên chưa có nhóm,
    /// trigger nghiệp vụ và dữ liệu nền mà môi trường nào cũng cần.
    /// </summary>
    public partial class ViewsTriggersAndReferenceData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Sinh viên của học kỳ hiện tại chưa vào nhóm nào.
            migrationBuilder.Sql("""
                CREATE VIEW teammy.vw_students_pool AS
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
                WHERE NOT EXISTS (
                    SELECT 1 FROM teammy.group_members gm
                    WHERE gm.user_id = u.user_id
                      AND gm.semester_id = ss.semester_id
                      AND gm.status IN (N'pending', N'member', N'leader'));
                """);

            // Thành viên chỉ vào được nhóm cùng học kỳ và cùng chuyên ngành.
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_group_members_rules ON teammy.group_members
                AFTER INSERT, UPDATE
                AS
                BEGIN
                    SET NOCOUNT ON;

                    IF (UPDATE(group_id) OR UPDATE(semester_id)) AND EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.groups g ON g.group_id = i.group_id
                        WHERE g.semester_id <> i.semester_id)
                        THROW 51001, 'group_member.semester_id must equal groups.semester_id', 1;

                    -- Quy tắc chuyên ngành chỉ áp dụng khi thêm thành viên mới.
                    IF EXISTS (SELECT 1 FROM deleted) RETURN;

                    -- Nhóm chưa có chuyên ngành sẽ lấy theo thành viên đầu tiên.
                    UPDATE g SET g.major_id = u.major_id
                    FROM teammy.groups g
                    JOIN inserted i ON i.group_id = g.group_id
                    JOIN teammy.users u ON u.user_id = i.user_id
                    WHERE g.major_id IS NULL AND u.major_id IS NOT NULL;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.groups g ON g.group_id = i.group_id
                        JOIN teammy.users u ON u.user_id = i.user_id
                        WHERE g.major_id <> u.major_id)
                        THROW 51002, 'User major must match group major', 1;
                END
                """);

            // Nhóm chỉ nhận được đề tài đang mở của cùng học kỳ.
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_groups_topic_rules ON teammy.groups
                AFTER INSERT, UPDATE
                AS
                BEGIN
                    SET NOCOUNT ON;

                    IF NOT (UPDATE(topic_id) OR UPDATE(semester_id)) RETURN;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.topics t ON t.topic_id = i.topic_id
                        WHERE t.semester_id <> i.semester_id)
                        THROW 51003, 'Group and Topic must belong to the same semester', 1;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.topics t ON t.topic_id = i.topic_id
                        WHERE t.status <> N'open')
                        THROW 51004, 'Topic must be open', 1;
                END
                """);

            // Loại người ứng tuyển phải khớp với loại bài đăng.
            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_candidates_post_type ON teammy.candidates
                AFTER INSERT, UPDATE
                AS
                BEGIN
                    SET NOCOUNT ON;

                    IF NOT (UPDATE(post_id) OR UPDATE(applicant_user_id) OR UPDATE(applicant_group_id)) RETURN;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.recruitment_posts p ON p.post_id = i.post_id
                        WHERE p.post_type = N'group_hiring'
                          AND (i.applicant_user_id IS NULL OR i.applicant_group_id IS NOT NULL))
                        THROW 51005, 'For group_hiring: applicant_user_id required, applicant_group_id must be NULL', 1;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.recruitment_posts p ON p.post_id = i.post_id
                        WHERE p.post_type = N'individual'
                          AND (i.applicant_group_id IS NULL OR i.applicant_user_id IS NOT NULL))
                        THROW 51006, 'For individual: applicant_group_id required, applicant_user_id must be NULL', 1;
                END
                """);

            migrationBuilder.Sql("""
                INSERT INTO teammy.roles (name) VALUES
                    (N'admin'), (N'moderator'), (N'mentor'), (N'student');

                INSERT INTO teammy.majors (major_id, major_name) VALUES
                    ('11111111-1111-1111-1111-111111111111', N'Software Engineering'),
                    ('22222222-2222-2222-2222-222222222222', N'Information Systems'),
                    ('33333333-3333-3333-3333-333333333333', N'Digital Product Design');

                INSERT INTO teammy.position_list (major_id, position_name) VALUES
                    ('11111111-1111-1111-1111-111111111111', N'Frontend Developer'),
                    ('11111111-1111-1111-1111-111111111111', N'Backend Developer'),
                    ('11111111-1111-1111-1111-111111111111', N'Full-stack Developer'),
                    ('11111111-1111-1111-1111-111111111111', N'Mobile Developer'),
                    ('11111111-1111-1111-1111-111111111111', N'QA / Tester'),
                    ('11111111-1111-1111-1111-111111111111', N'DevOps Engineer'),
                    ('11111111-1111-1111-1111-111111111111', N'Tech Lead'),
                    ('22222222-2222-2222-2222-222222222222', N'Business Analyst'),
                    ('22222222-2222-2222-2222-222222222222', N'Data Analyst'),
                    ('22222222-2222-2222-2222-222222222222', N'Backend Developer'),
                    ('22222222-2222-2222-2222-222222222222', N'Full-stack Developer'),
                    ('22222222-2222-2222-2222-222222222222', N'QA / Tester'),
                    ('22222222-2222-2222-2222-222222222222', N'Project Manager'),
                    ('33333333-3333-3333-3333-333333333333', N'UI/UX Designer'),
                    ('33333333-3333-3333-3333-333333333333', N'Product Designer'),
                    ('33333333-3333-3333-3333-333333333333', N'UX Researcher'),
                    ('33333333-3333-3333-3333-333333333333', N'Visual Designer'),
                    ('33333333-3333-3333-3333-333333333333', N'Product Manager');
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS teammy.trg_candidates_post_type;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS teammy.trg_groups_topic_rules;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS teammy.trg_group_members_rules;");
            migrationBuilder.Sql("DROP VIEW IF EXISTS teammy.vw_students_pool;");
            migrationBuilder.Sql("""
                DELETE FROM teammy.position_list;
                DELETE FROM teammy.majors;
                DELETE FROM teammy.roles;
                """);
        }
    }
}
