using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence;

public partial class AppDbContext
{
    internal const string StudentCodeIndex = "ux_users_student_code";
    internal const string GroupChatIndex = "ux_chat_group_single";
    internal const string OpenGroupPostIndex = "ux_posts_group_hiring_open";
    internal const string ActiveGroupMeetingIndex = "ux_meeting_bookings_active_group_slot";
    internal const string ScheduleMilestoneNameIndex = "ux_schedule_milestones_semester_name";

    // datetime2 không lưu DateTimeKind. Mọi mốc thời gian được lưu và đọc lại theo UTC,
    // nhờ đó API vẫn trả về giá trị có hậu tố "Z".
    private sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : v,
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateException ex) when (SqlServerErrors.Translate(ex) is { } translated)
        {
            throw translated;
        }
    }

    public async Task<OwnedTransaction> BeginOwnedTransactionAsync(CancellationToken ct)
        => new(Database.CurrentTransaction is null ? await Database.BeginTransactionAsync(ct) : null);

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    private static void ApplySqlServerRules(ModelBuilder modelBuilder)
    {
        ApplyColumnLengths(modelBuilder);
        ApplyDeleteRules(modelBuilder);
        ApplyCheckConstraints(modelBuilder);

        // Mỗi người chỉ có một lời mời đang chờ trong một nhóm.
        modelBuilder.Entity<Invitation>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<Invitation>()
            .HasIndex(e => new { e.GroupId, e.InviteeUserId }, "ux_invite_pending_per_user")
            .IsUnique()
            .HasFilter("[status] = 'pending'");

        // Một mentor hoặc một nhóm chỉ có một lịch hẹn còn hiệu lực ở mỗi giờ bắt đầu.
        const string activeMeetingFilter = "[status] IN ('pending','confirmed')";
        modelBuilder.Entity<MeetingBooking>()
            .HasIndex(e => new { e.MentorId, e.StartUtc }, "ux_meeting_bookings_active_slot")
            .IsUnique()
            .HasFilter(activeMeetingFilter);
        modelBuilder.Entity<MeetingBooking>()
            .HasIndex(e => new { e.GroupId, e.StartUtc }, ActiveGroupMeetingIndex)
            .IsUnique()
            .HasFilter(activeMeetingFilter);

        // Bảng có trigger: EF Core không được dùng mệnh đề OUTPUT khi lưu.
        modelBuilder.Entity<User>().ToTable(t => t.HasTrigger("trg_users_keep_student_code"));
        modelBuilder.Entity<Group>().ToTable(t => t.HasTrigger("trg_groups_topic_rules"));
        modelBuilder.Entity<GroupMember>().ToTable(t => t.HasTrigger("trg_group_members_rules"));
        modelBuilder.Entity<User>().ToTable(t => t.HasTrigger("trg_users_active_group_major"));
        modelBuilder.Entity<Group>().ToTable(t => t.HasTrigger("trg_groups_active_member_majors"));
        modelBuilder.Entity<Semester>().ToTable(t => t.HasTrigger("trg_semesters_active_member_majors"));
        modelBuilder.Entity<Candidate>().ToTable(t => t.HasTrigger("trg_candidates_post_type"));
        modelBuilder.Entity<UserReport>().ToTable(t => t.HasTrigger("trg_reports_clear_deleted_post_snapshot"));
        modelBuilder.Entity<RecruitmentPost>().ToTable(t => t.HasTrigger("trg_posts_clear_report_snapshots"));
        modelBuilder.Entity<GroupMember>().HasIndex(m => new { m.GroupId, m.Status, m.JoinedAt, m.GroupMemberId },
            "ix_group_members_group_status_joined").IsDescending(false, true, false, false).IncludeProperties(m => m.UserId);
    }

    // Cột dùng trong index, index có điều kiện hoặc ràng buộc CHECK không được là nvarchar(max).
    private static void ApplyColumnLengths(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ChatSession>().Property(e => e.Type).HasMaxLength(32);
        modelBuilder.Entity<GroupMember>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<RecruitmentPost>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<RecruitmentPost>().Property(e => e.PostType).HasMaxLength(32);
        modelBuilder.Entity<BacklogItem>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<Milestone>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<UserReport>().Property(e => e.Status).HasMaxLength(32);
        modelBuilder.Entity<UserReport>().Property(e => e.TargetType).HasMaxLength(32);
    }

    // SQL Server không cho phép hai đường xóa dây chuyền cùng dẫn tới một bảng.
    // Chỉ giữ cascade ở database cho các chuỗi thuộc về nhóm, bài đăng, bảng công việc, phiên chat.
    // Liên kết còn lại là NO ACTION, repository tự dọn dữ liệu trước khi xóa.
    private static void ApplyDeleteRules(ModelBuilder modelBuilder)
    {
        // Ứng dụng chỉ vô hiệu hóa người dùng và không bao giờ xóa học kỳ.
        var keepCascade = new[] { typeof(UserRole), typeof(StudentSemester), typeof(SemesterPolicy) };
        foreach (var foreignKey in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
        {
            var principal = foreignKey.PrincipalEntityType.ClrType;
            if ((principal == typeof(User) || principal == typeof(Semester))
                && !keepCascade.Contains(foreignKey.DeclaringEntityType.ClrType))
            {
                foreignKey.DeleteBehavior = DeleteBehavior.ClientSetNull;
            }
        }

        NoAction<User, Major>(modelBuilder, nameof(User.MajorId));
        NoAction<Topic, Major>(modelBuilder, nameof(Topic.MajorId));
        NoAction<Group, Major>(modelBuilder, nameof(Group.MajorId));
        NoAction<RecruitmentPost, Major>(modelBuilder, nameof(RecruitmentPost.MajorId));
        NoAction<User, PositionList>(modelBuilder, nameof(User.DesiredPositionId));
        NoAction<Group, Topic>(modelBuilder, nameof(Group.TopicId));
        NoAction<Invitation, Topic>(modelBuilder, nameof(Invitation.TopicId));
        NoAction<TaskItem, Group>(modelBuilder, nameof(TaskItem.GroupId));
        NoAction<TaskItem, BacklogItem>(modelBuilder, nameof(TaskItem.BacklogItemId));
        NoAction<MilestoneItem, BacklogItem>(modelBuilder, nameof(MilestoneItem.BacklogItemId));
        NoAction<Candidate, Group>(modelBuilder, nameof(Candidate.ApplicantGroupId));
        NoAction<ChatSessionRead, Message>(modelBuilder, nameof(ChatSessionRead.LastReadMessageId));

        // Giữ lại lịch sử hoạt động khi xóa nhóm.
        ForeignKey<ActivityLog, Group>(modelBuilder, nameof(ActivityLog.GroupId)).DeleteBehavior = DeleteBehavior.SetNull;
    }

    private static void NoAction<TDependent, TPrincipal>(ModelBuilder modelBuilder, string property)
        => ForeignKey<TDependent, TPrincipal>(modelBuilder, property).DeleteBehavior = DeleteBehavior.ClientSetNull;

    private static IMutableForeignKey ForeignKey<TDependent, TPrincipal>(ModelBuilder modelBuilder, string property)
        => modelBuilder.Model.FindEntityType(typeof(TDependent))!
            .GetForeignKeys()
            .Single(fk => fk.PrincipalEntityType.ClrType == typeof(TPrincipal)
                          && fk.Properties.Count == 1
                          && fk.Properties[0].Name == property);

    private static void ApplyCheckConstraints(ModelBuilder modelBuilder)
    {
        // Cùng tập khoảng trắng Unicode với string.Trim() của .NET.
        const string whitespace = "NCHAR(9)+NCHAR(10)+NCHAR(11)+NCHAR(12)+NCHAR(13)+NCHAR(32)+NCHAR(133)+NCHAR(160)+NCHAR(5760)"
            + "+NCHAR(8192)+NCHAR(8193)+NCHAR(8194)+NCHAR(8195)+NCHAR(8196)+NCHAR(8197)+NCHAR(8198)+NCHAR(8199)"
            + "+NCHAR(8200)+NCHAR(8201)+NCHAR(8202)+NCHAR(8232)+NCHAR(8233)+NCHAR(8239)+NCHAR(8287)+NCHAR(12288)";
        Check<User>(modelBuilder, "ck_users_student_code_canonical",
            $"[student_code] IS NULL OR (DATALENGTH([student_code]) > 0 AND DATALENGTH([student_code]) = DATALENGTH(TRIM({whitespace} FROM [student_code] COLLATE Latin1_General_100_BIN2)))");
        Check<Role>(modelBuilder, "ck_roles_name", "[name] IN ('admin','moderator','mentor','student')");
        Check<SemesterPolicy>(modelBuilder, "ck_semester_policy_size", "[desired_group_size_min] > 0 AND [desired_group_size_max] >= [desired_group_size_min]");
        Check<Topic>(modelBuilder, "ck_topics_status", "[status] IN ('open','closed','archived')");
        Check<Group>(modelBuilder, "ck_groups_status", "[status] IN ('recruiting','active','pending_close','closed')");
        Check<Group>(modelBuilder, "ck_groups_max_members", "[max_members] > 0");
        Check<GroupMember>(modelBuilder, "ck_group_members_status", "[status] IN ('pending','member','leader','left','removed','failed','completed')");
        Check<MeetingBooking>(modelBuilder, "ck_meeting_bookings_status", "[status] IN ('pending','confirmed','rejected','cancelled')");
        Check<MentorRequest>(modelBuilder, "ck_mentor_requests_status", "[status] IN ('open','submitted','changes_requested','approved','cancelled')");
        Check<RequestSubmission>(modelBuilder, "ck_request_submissions_decision", "[decision] IS NULL OR [decision] IN ('approved','changes_requested')");
        Check<MeetingBooking>(modelBuilder, "ck_meeting_bookings_type", "[meeting_type] IN ('in_person','online')");
        Check<ScheduleMilestone>(modelBuilder, "ck_schedule_milestones_kind", "[kind] IN ('review','defense')");
        Check<ScheduleMilestone>(modelBuilder, "ck_schedule_milestones_dates", "[end_date] >= [start_date]");
        Check<ScheduleSession>(modelBuilder, "ck_schedule_sessions_time", "[end_utc] > [start_utc]");
        Check<DeliverableRequirement>(modelBuilder, "ck_deliverable_requirements_kind", "[kind] IN ('file','link','any')");
        Check<RecruitmentPost>(modelBuilder, "ck_recruitment_posts_status", "[status] IN ('open','closed','expired','removed')");
        Check<RecruitmentPost>(modelBuilder, "ck_recruitment_posts_kind",
            "([post_type] = 'group_hiring' AND [group_id] IS NOT NULL AND [user_id] IS NULL) OR ([post_type] = 'individual' AND [user_id] IS NOT NULL AND [group_id] IS NULL)");
        Check<Candidate>(modelBuilder, "ck_candidates_status", "[status] IN ('pending','accepted','rejected','withdrawn','expired')");
        Check<Invitation>(modelBuilder, "ck_invitations_status", "[status] IN ('pending','accepted','rejected','expired','revoked')");
        Check<BacklogItem>(modelBuilder, "ck_backlog_items_status", "[status] IN ('planned','ready','in_progress','blocked','completed','archived')");
        Check<Milestone>(modelBuilder, "ck_milestones_status", "[status] IN ('planned','in_progress','completed','blocked','archived','slipped')");
        Check<ChatSession>(modelBuilder, "ck_chat_sessions_type", "[type] IN ('dm','group','project')");
        Check<ChatSession>(modelBuilder, "ck_chat_sessions_group_required", "[type] NOT IN ('group','project') OR [group_id] IS NOT NULL");
        Check<Announcement>(modelBuilder, "ck_announcements_scope",
            "[scope] IN ('global','semester','role','group','groups_without_topic','groups_understaffed','students_without_group','students')");
        Check<UserReport>(modelBuilder, "ck_user_reports_status", "[status] IN ('open','in_progress','resolved','dismissed')");
        Check<UserReport>(modelBuilder, "ck_user_reports_target_type", "[target_type] IN ('post','message','task_comment','user','file')");
    }

    private static void Check<TEntity>(ModelBuilder modelBuilder, string name, string sql) where TEntity : class
        => modelBuilder.Entity<TEntity>().ToTable(t => t.HasCheckConstraint(name, sql));
}
