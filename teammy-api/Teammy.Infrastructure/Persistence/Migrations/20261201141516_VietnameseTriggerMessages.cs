using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Chuyển thông báo lỗi của các trigger nghiệp vụ sang tiếng Việt.
    /// Thông báo này được trả về cho người dùng (mã lỗi 51001-51999).
    /// </summary>
    public partial class VietnameseTriggerMessages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
            => AlterTriggers(migrationBuilder,
                memberSemester: "Học kỳ của thành viên phải trùng với học kỳ của nhóm.",
                memberMajor: "Chuyên ngành của sinh viên phải trùng với chuyên ngành của nhóm.",
                topicSemester: "Nhóm và đề tài phải thuộc cùng một học kỳ.",
                topicOpen: "Đề tài phải đang mở.",
                groupHiring: "Bài tuyển thành viên chỉ nhận đơn ứng tuyển của sinh viên.",
                individual: "Bài hồ sơ chỉ nhận lời mời từ nhóm.");

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
            => AlterTriggers(migrationBuilder,
                memberSemester: "group_member.semester_id must equal groups.semester_id",
                memberMajor: "User major must match group major",
                topicSemester: "Group and Topic must belong to the same semester",
                topicOpen: "Topic must be open",
                groupHiring: "For group_hiring: applicant_user_id required, applicant_group_id must be NULL",
                individual: "For individual: applicant_group_id required, applicant_user_id must be NULL");

        private static void AlterTriggers(
            MigrationBuilder migrationBuilder,
            string memberSemester,
            string memberMajor,
            string topicSemester,
            string topicOpen,
            string groupHiring,
            string individual)
        {
            // Thành viên chỉ vào được nhóm cùng học kỳ và cùng chuyên ngành.
            migrationBuilder.Sql($"""
                ALTER TRIGGER teammy.trg_group_members_rules ON teammy.group_members
                AFTER INSERT, UPDATE
                AS
                BEGIN
                    SET NOCOUNT ON;

                    IF (UPDATE(group_id) OR UPDATE(semester_id)) AND EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.groups g ON g.group_id = i.group_id
                        WHERE g.semester_id <> i.semester_id)
                        THROW 51001, N'{memberSemester}', 1;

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
                        THROW 51002, N'{memberMajor}', 1;
                END
                """);

            // Nhóm chỉ nhận được đề tài đang mở của cùng học kỳ.
            migrationBuilder.Sql($"""
                ALTER TRIGGER teammy.trg_groups_topic_rules ON teammy.groups
                AFTER INSERT, UPDATE
                AS
                BEGIN
                    SET NOCOUNT ON;

                    IF NOT (UPDATE(topic_id) OR UPDATE(semester_id)) RETURN;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.topics t ON t.topic_id = i.topic_id
                        WHERE t.semester_id <> i.semester_id)
                        THROW 51003, N'{topicSemester}', 1;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.topics t ON t.topic_id = i.topic_id
                        WHERE t.status <> N'open')
                        THROW 51004, N'{topicOpen}', 1;
                END
                """);

            // Loại người ứng tuyển phải khớp với loại bài đăng.
            migrationBuilder.Sql($"""
                ALTER TRIGGER teammy.trg_candidates_post_type ON teammy.candidates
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
                        THROW 51005, N'{groupHiring}', 1;

                    IF EXISTS (
                        SELECT 1 FROM inserted i
                        JOIN teammy.recruitment_posts p ON p.post_id = i.post_id
                        WHERE p.post_type = N'individual'
                          AND (i.applicant_group_id IS NULL OR i.applicant_user_id IS NOT NULL))
                        THROW 51006, N'{individual}', 1;
                END
                """);
        }
    }
}
