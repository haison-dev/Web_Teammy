using System.Text;
using Microsoft.EntityFrameworkCore;
using Teammy.Infrastructure.Persistence.Models;
using DomainSemesterPolicy = Teammy.Domain.Semesters.SemesterPolicy;

namespace Teammy.Infrastructure.Persistence;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<NetworkOutage> NetworkOutages => Set<NetworkOutage>();

    public virtual DbSet<ActivityLog> ActivityLogs { get; set; }
    public virtual DbSet<Announcement> Announcements { get; set; }

    public virtual DbSet<BacklogItem> BacklogItems { get; set; }

    public virtual DbSet<Board> Boards { get; set; }

    public virtual DbSet<StaffProfile> StaffProfiles { get; set; }

    public virtual DbSet<Candidate> Candidates { get; set; }

    public virtual DbSet<ChatSession> ChatSessions { get; set; }

    public virtual DbSet<ChatSessionParticipant> ChatSessionParticipants { get; set; }

    public virtual DbSet<ChatSessionRead> ChatSessionReads { get; set; }

    public virtual DbSet<Column> Columns { get; set; }

    public virtual DbSet<Comment> Comments { get; set; }

    public virtual DbSet<Group> Groups { get; set; }

    public virtual DbSet<GroupMember> GroupMembers { get; set; }
    public virtual DbSet<GroupMemberRole> GroupMemberRoles { get; set; }
    public virtual DbSet<MentorRequest> MentorRequests { get; set; }
    public virtual DbSet<RequestSubmission> RequestSubmissions { get; set; }
    public virtual DbSet<RequestSubmissionFile> RequestSubmissionFiles { get; set; }
    public virtual DbSet<DeliverableRequirement> DeliverableRequirements { get; set; }
    public virtual DbSet<DeliverableSubmission> DeliverableSubmissions { get; set; }
    public virtual DbSet<DeliverableFile> DeliverableFiles { get; set; }
    public virtual DbSet<MentorAvailability> MentorAvailabilities { get; set; }
    public virtual DbSet<MeetingBooking> MeetingBookings { get; set; }
    public virtual DbSet<ScheduleMilestone> ScheduleMilestones { get; set; }
    public virtual DbSet<ScheduleSession> ScheduleSessions { get; set; }
    public virtual DbSet<ScheduleSessionLecturer> ScheduleSessionLecturers { get; set; }

    public virtual DbSet<Invitation> Invitations { get; set; }

    public virtual DbSet<Major> Majors { get; set; }

    public virtual DbSet<PositionList> PositionLists { get; set; }

    public virtual DbSet<Message> Messages { get; set; }

    public virtual DbSet<Milestone> Milestones { get; set; }

    public virtual DbSet<MilestoneItem> MilestoneItems { get; set; }

    public virtual DbSet<VwStudentsPool> VwStudentsPools { get; set; }

    public virtual DbSet<RecruitmentPost> RecruitmentPosts { get; set; }
    internal IQueryable<RecruitmentPost> PostsWithEffectiveStatus => RecruitmentPosts
        .FromSqlRaw("SELECT * FROM teammy.v_recruitment_post_status").AsNoTracking();
    internal IQueryable<Candidate> CandidatesWithEffectiveStatus => Candidates
        .FromSqlRaw("SELECT * FROM teammy.v_candidate_status").AsNoTracking();

    internal IQueryable<Candidate> PendingApplications => Candidates.Where(c => c.Status == "pending" &&
        !SemesterPolicies.Any(policy => policy.SemesterId == c.Post.SemesterId &&
            policy.TeamSelfSelectEnd < DateOnly.FromDateTime(DateTime.UtcNow)));

    public virtual DbSet<Permission> Permissions { get; set; }

    public virtual DbSet<RolePermission> RolePermissions { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<Semester> Semesters { get; set; }

    public virtual DbSet<SemesterPolicy> SemesterPolicies { get; set; }

    public virtual DbSet<SkillAlias> SkillAliases { get; set; }

    public virtual DbSet<SkillDictionary> SkillDictionaries { get; set; }

    public virtual DbSet<StudentSemester> StudentSemesters { get; set; }

    public virtual DbSet<TaskItem> Tasks { get; set; }

    public virtual DbSet<TaskFile> TaskFiles { get; set; }

    public virtual DbSet<TaskAssignment> TaskAssignments { get; set; }

    public virtual DbSet<Topic> Topics { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserReport> UserReports { get; set; }

    public virtual DbSet<UserRole> UserRoles { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<NetworkOutage>(entity =>
        {
            entity.ToTable("network_outages", "teammy", t => t.HasCheckConstraint(
                "ck_network_outages_interval", "[reconnected_at] >= [disconnected_at]"));
            entity.HasKey(o => new { o.UserId, o.OutageId }).HasName("network_outages_pkey");
            entity.HasOne<User>().WithMany().HasForeignKey(o => o.UserId);
        });

        modelBuilder.Entity<ActivityLog>(entity =>
        {
            entity.HasKey(e => e.ActivityId).HasName("activity_logs_pkey");

            entity.ToTable("activity_logs", "teammy");

            entity.HasIndex(e => new { e.GroupId, e.CreatedAt }, "ix_activity_logs_group").IsDescending(false, true);
            entity.HasIndex(e => new { e.ActorId, e.CreatedAt }, "ix_activity_logs_actor").IsDescending(false, true);

            entity.Property(e => e.ActivityId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("success");
            entity.Property(e => e.Severity).HasDefaultValue("info");

            entity.HasOne(d => d.Actor).WithMany()
                .HasForeignKey(d => d.ActorId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("activity_logs_actor_id_fkey");

            entity.HasOne(d => d.TargetUser).WithMany()
                .HasForeignKey(d => d.TargetUserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("activity_logs_target_user_id_fkey");

            entity.HasOne(d => d.Group).WithMany()
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("activity_logs_group_id_fkey");
        });

        modelBuilder.Entity<Announcement>(entity =>
        {
            entity.HasKey(e => e.AnnouncementId).HasName("announcements_pkey");

            entity.ToTable("announcements", "teammy");

            entity.Property(e => e.AnnouncementId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Pinned).HasDefaultValue(false);
            entity.Property(e => e.PublishAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Scope).HasDefaultValue("semester");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.Announcements)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("announcements_created_by_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.Announcements)
                .HasForeignKey(d => d.SemesterId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("announcements_semester_id_fkey");

        });

        modelBuilder.Entity<BacklogItem>(entity =>
        {
            entity.HasKey(e => e.BacklogItemId).HasName("backlog_items_pkey");

            entity.ToTable("backlog_items", "teammy");

            entity.HasIndex(e => e.OwnerUserId, "ix_backlog_items_owner");

            entity.HasIndex(e => new { e.GroupId, e.Status }, "ix_backlog_items_group_status");

            entity.Property(e => e.BacklogItemId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("planned");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.BacklogItemcreatedBies)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("backlog_items_created_by_fkey");

            entity.HasOne(d => d.Group).WithMany(p => p.BacklogItems)
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("backlog_items_group_id_fkey");

            entity.HasOne(d => d.OwnerUser).WithMany(p => p.BacklogItemownerUsers)
                .HasForeignKey(d => d.OwnerUserId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("backlog_items_owner_user_id_fkey");
        });

        modelBuilder.Entity<Board>(entity =>
        {
            entity.HasKey(e => e.BoardId).HasName("boards_pkey");

            entity.ToTable("boards", "teammy");

            entity.HasIndex(e => e.GroupId, "boards_group_id_key").IsUnique();

            entity.Property(e => e.BoardId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.BoardName).HasDefaultValue("Board");

            entity.HasOne(d => d.Group).WithOne(p => p.Board)
                .HasForeignKey<Board>(d => d.GroupId)
                .HasConstraintName("boards_group_id_fkey");
        });

        modelBuilder.Entity<Candidate>(entity =>
        {
            entity.HasKey(e => e.CandidateId).HasName("candidates_pkey");

            entity.ToTable("candidates", "teammy");

            entity.HasIndex(e => new { e.PostId, e.ApplicantGroupId }, "ux_cand_post_group")
                .IsUnique()
                .HasFilter("[applicant_group_id] IS NOT NULL");

            entity.HasIndex(e => new { e.PostId, e.ApplicantUserId }, "ux_cand_post_user")
                .IsUnique()
                .HasFilter("[applicant_user_id] IS NOT NULL");

            entity.Property(e => e.CandidateId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("pending");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.ApplicantGroup).WithMany(p => p.Candidates)
                .HasForeignKey(d => d.ApplicantGroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("candidates_applicant_group_id_fkey");

            entity.HasOne(d => d.ApplicantUser).WithMany(p => p.CandidateapplicantUsers)
                .HasForeignKey(d => d.ApplicantUserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("candidates_applicant_user_id_fkey");

            entity.HasOne(d => d.AppliedByUser).WithMany(p => p.CandidateappliedByUsers)
                .HasForeignKey(d => d.AppliedByUserId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("candidates_applied_by_user_id_fkey");

            entity.HasOne(d => d.Post).WithMany(p => p.Candidates)
                .HasForeignKey(d => d.PostId)
                .HasConstraintName("candidates_post_id_fkey");
        });

        modelBuilder.Entity<ChatSession>(entity =>
        {
            entity.HasKey(e => e.ChatSessionId).HasName("chat_sessions_pkey");

            entity.ToTable("chat_sessions", "teammy");

            entity.HasIndex(e => e.GroupId, GroupChatIndex)
                .IsUnique()
                .HasFilter("[type] = 'group'");

            entity.HasIndex(e => e.GroupId, "ux_chat_project_single")
                .IsUnique()
                .HasFilter("[type] = 'project'");

            entity.HasIndex(e => new { e.ParticipantA, e.ParticipantB }, "ux_chat_dm_pair")
                .IsUnique()
                .HasFilter("[type] = 'dm'");

            entity.Property(e => e.ChatSessionId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Members).HasDefaultValue(0);
            entity.Property(e => e.Type).HasDefaultValue("group");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.IsPinned).HasDefaultValue(false);

            entity.HasOne(d => d.Group).WithMany(p => p.ChatSessions)
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("chat_sessions_group_id_fkey");
        });

        modelBuilder.Entity<ChatSessionParticipant>(entity =>
        {
            entity.HasKey(e => new { e.ChatSessionId, e.UserId }).HasName("chat_session_participants_pkey");

            entity.ToTable("chat_session_participants", "teammy");

            entity.HasIndex(e => e.UserId, "ix_chat_session_participants_user");

            entity.Property(e => e.JoinedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.ChatSession).WithMany(p => p.ChatSessionParticipants)
                .HasForeignKey(d => d.ChatSessionId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("chat_session_participants_session_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.ChatSessionParticipants)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("chat_session_participants_user_id_fkey");
        });

        modelBuilder.Entity<ChatSessionRead>(entity =>
        {
            entity.HasKey(e => new { e.ChatSessionId, e.UserId }).HasName("chat_session_reads_pkey");

            entity.ToTable("chat_session_reads", "teammy");

            entity.HasIndex(e => e.UserId, "ix_chat_session_reads_user");

            entity.Property(e => e.LastReadAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.ChatSession).WithMany()
                .HasForeignKey(d => d.ChatSessionId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("chat_session_reads_session_id_fkey");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("chat_session_reads_user_id_fkey");

            entity.HasOne<Message>().WithMany()
                .HasForeignKey(d => d.LastReadMessageId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("chat_session_reads_last_message_id_fkey");
        });

        modelBuilder.Entity<Column>(entity =>
        {
            entity.HasKey(e => e.ColumnId).HasName("columns_pkey");

            entity.ToTable("columns", "teammy");

            entity.HasIndex(e => new { e.BoardId, e.ColumnName }, "columns_board_id_column_name_key").IsUnique();

            entity.HasIndex(e => new { e.BoardId, e.Position }, "columns_board_id_position_key").IsUnique();

            entity.Property(e => e.ColumnId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.IsDone).HasDefaultValue(false);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Board).WithMany(p => p.Columns)
                .HasForeignKey(d => d.BoardId)
                .HasConstraintName("columns_board_id_fkey");
        });

        modelBuilder.Entity<TaskFile>(entity =>
        {
            entity.HasKey(e => e.FileId).HasName("task_files_pkey");
            entity.ToTable("task_files", "teammy");
            entity.HasIndex(e => e.TaskId, "ix_task_files_task");
            entity.Property(e => e.FileId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.StorageKey).HasMaxLength(200);
            entity.Property(e => e.FileName).HasMaxLength(255);
            entity.Property(e => e.ContentType).HasMaxLength(100);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            // Tệp đi theo công việc (xóa dây chuyền cùng bảng công việc của nhóm); người tải lên chỉ bị vô hiệu hóa, không bị xóa.
            entity.HasOne(d => d.Task).WithMany()
                .HasForeignKey(d => d.TaskId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("task_files_task_id_fkey");
            entity.HasOne(d => d.Uploader).WithMany()
                .HasForeignKey(d => d.UploadedBy)
                .HasConstraintName("task_files_uploaded_by_fkey");
        });

        modelBuilder.Entity<Comment>(entity =>
        {
            entity.HasKey(e => e.CommentId).HasName("comments_pkey");

            entity.ToTable("comments", "teammy");

            entity.Property(e => e.CommentId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Task).WithMany(p => p.Comments)
                .HasForeignKey(d => d.TaskId)
                .HasConstraintName("comments_task_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.Comments)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("comments_user_id_fkey");
        });

        modelBuilder.Entity<Group>(entity =>
        {
            entity.HasKey(e => e.GroupId).HasName("groups_pkey");

            entity.ToTable("groups", "teammy");

            entity.HasIndex(e => new { e.SemesterId, e.Name }, "groups_semester_id_name_key").IsUnique();

            entity.HasIndex(e => e.TopicId, "ux_group_unique_topic")
                .IsUnique()
                .HasFilter("[topic_id] IS NOT NULL");

            entity.Property(e => e.GroupId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("recruiting");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Major).WithMany(p => p.Groups)
                .HasForeignKey(d => d.MajorId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("groups_major_id_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.Groups)
                .HasForeignKey(d => d.SemesterId)
                .HasConstraintName("groups_semester_id_fkey");

            entity.HasOne(d => d.Topic).WithOne(p => p.Group)
                .HasForeignKey<Group>(d => d.TopicId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("groups_topic_id_fkey");

            // Thông báo không còn liên kết với nhóm bằng khóa ngoại
            entity.Ignore(e => e.Announcements);
        });

        modelBuilder.Entity<GroupMentor>(entity =>
        {
            entity.ToTable("group_mentors", "teammy", t => t.HasTrigger("trg_group_mentors_legacy_projection"));
            entity.HasKey(m => new { m.GroupId, m.UserId });
            entity.HasIndex(m => m.GroupId).IsUnique().HasFilter("[is_primary] = 1");
            entity.HasOne(m => m.Group).WithMany(g => g.Mentors).HasForeignKey(m => m.GroupId);
            entity.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<GroupMember>(entity =>
        {
            entity.HasKey(e => e.GroupMemberId).HasName("group_members_pkey");

            entity.ToTable("group_members", "teammy");

            entity.HasIndex(e => e.GroupId, "ux_group_single_leader")
                .IsUnique()
                .HasFilter("[status] = 'leader'");

            entity.HasIndex(e => new { e.UserId, e.SemesterId }, "ux_member_user_semester_active")
                .IsUnique()
                .HasFilter("[status] IN ('pending','member','leader')");

            entity.Property(e => e.GroupMemberId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.JoinedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Group).WithMany(p => p.GroupMembers)
                .HasForeignKey(d => d.GroupId)
                .HasConstraintName("group_members_group_id_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.GroupMembers)
                .HasForeignKey(d => d.SemesterId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("group_members_semester_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.GroupMembers)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("group_members_user_id_fkey");
        });

        modelBuilder.Entity<GroupMemberRole>(entity =>
        {
            entity.HasKey(e => e.GroupMemberRoleId).HasName("group_member_roles_pkey");

            entity.ToTable("group_member_roles", "teammy");

            entity.HasIndex(e => new { e.GroupMemberId, e.RoleName }, "ux_group_member_role")
                .IsUnique();

            entity.Property(e => e.GroupMemberRoleId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.AssignedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne<GroupMember>()
                .WithMany()
                .HasForeignKey(e => e.GroupMemberId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("group_member_roles_group_member_id_fkey");

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(e => e.AssignedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("group_member_roles_assigned_by_fkey");
        });

        modelBuilder.Entity<MentorRequest>(entity =>
        {
            entity.HasKey(e => e.RequestId).HasName("mentor_requests_pkey");

            entity.ToTable("mentor_requests", "teammy");

            entity.HasIndex(e => new { e.GroupId, e.CreatedAt }, "ix_mentor_requests_group").IsDescending(false, true);
            entity.HasIndex(e => new { e.MentorId, e.Status }, "ix_mentor_requests_mentor");

            entity.Property(e => e.RequestId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Title).HasMaxLength(200);
            entity.Property(e => e.Description).HasMaxLength(4000);
            entity.Property(e => e.Status).HasMaxLength(32).HasDefaultValue("open");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Group).WithMany(p => p.MentorRequests)
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("mentor_requests_group_id_fkey");

            entity.HasOne(d => d.Mentor).WithMany()
                .HasForeignKey(d => d.MentorId)
                .HasConstraintName("mentor_requests_mentor_id_fkey");
        });

        modelBuilder.Entity<RequestSubmission>(entity =>
        {
            entity.HasKey(e => e.SubmissionId).HasName("request_submissions_pkey");

            entity.ToTable("request_submissions", "teammy");

            entity.HasIndex(e => new { e.RequestId, e.Version }, "ux_request_submissions_version").IsUnique();

            entity.Property(e => e.SubmissionId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Note).HasMaxLength(2000);
            entity.Property(e => e.LinkUrl).HasMaxLength(500);
            entity.Property(e => e.Decision).HasMaxLength(32);
            entity.Property(e => e.ReviewComment).HasMaxLength(4000);
            entity.Property(e => e.SubmittedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Request).WithMany(p => p.Submissions)
                .HasForeignKey(d => d.RequestId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("request_submissions_request_id_fkey");

            entity.HasOne(d => d.Submitter).WithMany()
                .HasForeignKey(d => d.SubmittedBy)
                .HasConstraintName("request_submissions_submitted_by_fkey");

            entity.HasOne(d => d.Reviewer).WithMany()
                .HasForeignKey(d => d.ReviewedBy)
                .HasConstraintName("request_submissions_reviewed_by_fkey");
        });

        modelBuilder.Entity<RequestSubmissionFile>(entity =>
        {
            entity.HasKey(e => e.FileId).HasName("request_submission_files_pkey");

            entity.ToTable("request_submission_files", "teammy");

            entity.HasIndex(e => e.SubmissionId, "ix_request_submission_files_submission");

            entity.Property(e => e.FileId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.StorageKey).HasMaxLength(200);
            entity.Property(e => e.FileName).HasMaxLength(255);
            entity.Property(e => e.ContentType).HasMaxLength(100);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Submission).WithMany(p => p.Files)
                .HasForeignKey(d => d.SubmissionId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("request_submission_files_submission_id_fkey");
        });

        modelBuilder.Entity<MentorAvailability>(entity =>
        {
            entity.HasKey(e => e.AvailabilityId).HasName("mentor_availability_pkey");

            entity.ToTable("mentor_availability", "teammy");

            entity.HasIndex(e => new { e.MentorId, e.StartUtc }, "ux_mentor_availability_start").IsUnique();

            entity.Property(e => e.AvailabilityId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Mentor).WithMany()
                .HasForeignKey(d => d.MentorId)
                .HasConstraintName("mentor_availability_mentor_id_fkey");
        });

        modelBuilder.Entity<MeetingBooking>(entity =>
        {
            entity.HasKey(e => e.BookingId).HasName("meeting_bookings_pkey");

            entity.ToTable("meeting_bookings", "teammy");

            entity.HasIndex(e => new { e.GroupId, e.StartUtc }, "ix_meeting_bookings_group");
            entity.HasIndex(e => new { e.MentorId, e.StartUtc }, "ix_meeting_bookings_mentor");

            entity.Property(e => e.RowVersion).IsRowVersion();
            // Migration tạo FK cho booking đang hiệu lực tới unique index hiện có trên giờ rảnh.
            entity.Property<DateTime?>("ActiveStartUtc").HasColumnName("active_start_utc")
                .HasComputedColumnSql("CASE WHEN [status] IN ('pending','confirmed') THEN [start_utc] END", stored: true);
            entity.Property(e => e.BookingId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Topic).HasMaxLength(200);
            entity.Property(e => e.Status).HasMaxLength(32).HasDefaultValue("pending");
            entity.Property(e => e.MeetingType).HasMaxLength(32);
            entity.Property(e => e.Location).HasMaxLength(200);
            entity.Property(e => e.MeetingLink).HasMaxLength(500);

            entity.HasOne(d => d.Group).WithMany()
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("meeting_bookings_group_id_fkey");

            entity.HasOne(d => d.Mentor).WithMany()
                .HasForeignKey(d => d.MentorId)
                .HasConstraintName("meeting_bookings_mentor_id_fkey");
        });

        modelBuilder.Entity<ScheduleMilestone>(entity =>
        {
            entity.HasKey(e => e.MilestoneId).HasName("schedule_milestones_pkey");

            entity.ToTable("schedule_milestones", "teammy");

            entity.HasIndex(e => new { e.SemesterId, e.Name }, ScheduleMilestoneNameIndex).IsUnique();

            entity.Property(e => e.MilestoneId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Name).HasMaxLength(200);
            entity.Property(e => e.Kind).HasMaxLength(16);
            entity.Property(e => e.Description).HasMaxLength(1000);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Semester).WithMany()
                .HasForeignKey(d => d.SemesterId)
                .HasConstraintName("schedule_milestones_semester_id_fkey");
        });

        modelBuilder.Entity<ScheduleSession>(entity =>
        {
            entity.HasKey(e => e.SessionId).HasName("schedule_sessions_pkey");

            entity.ToTable("schedule_sessions", "teammy");

            entity.HasIndex(e => new { e.MilestoneId, e.StartUtc }, "ix_schedule_sessions_milestone");
            entity.HasIndex(e => new { e.GroupId, e.StartUtc }, "ix_schedule_sessions_group");

            entity.Property(e => e.SessionId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Room).HasMaxLength(100);
            entity.Property(e => e.Note).HasMaxLength(500);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Milestone).WithMany(p => p.Sessions)
                .HasForeignKey(d => d.MilestoneId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("schedule_sessions_milestone_id_fkey");

            entity.HasOne(d => d.Group).WithMany()
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("schedule_sessions_group_id_fkey");
        });

        modelBuilder.Entity<DeliverableRequirement>(entity =>
        {
            entity.HasKey(e => e.RequirementId).HasName("deliverable_requirements_pkey");

            entity.ToTable("deliverable_requirements", "teammy");

            entity.HasIndex(e => new { e.MilestoneId, e.Name }, "ux_deliverable_requirements_name").IsUnique();

            entity.Property(e => e.RequirementId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.Name).HasMaxLength(200);
            entity.Property(e => e.Kind).HasMaxLength(10);
            entity.Property(e => e.Description).HasMaxLength(1000);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Milestone).WithMany()
                .HasForeignKey(d => d.MilestoneId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("deliverable_requirements_milestone_id_fkey");
        });

        modelBuilder.Entity<DeliverableSubmission>(entity =>
        {
            entity.HasKey(e => e.SubmissionId).HasName("deliverable_submissions_pkey");

            entity.ToTable("deliverable_submissions", "teammy");

            entity.HasIndex(e => new { e.RequirementId, e.GroupId, e.Version }, "ux_deliverable_submissions_version").IsUnique();
            entity.HasIndex(e => e.GroupId, "ix_deliverable_submissions_group");

            entity.Property(e => e.SubmissionId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.LinkUrl).HasMaxLength(1000);
            entity.Property(e => e.Note).HasMaxLength(1000);
            entity.Property(e => e.SubmittedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Requirement).WithMany(p => p.Submissions)
                .HasForeignKey(d => d.RequirementId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("deliverable_submissions_requirement_id_fkey");

            entity.HasOne(d => d.Group).WithMany()
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("deliverable_submissions_group_id_fkey");

            entity.HasOne(d => d.Submitter).WithMany()
                .HasForeignKey(d => d.SubmittedBy)
                .HasConstraintName("deliverable_submissions_submitted_by_fkey");
        });

        modelBuilder.Entity<DeliverableFile>(entity =>
        {
            entity.HasKey(e => e.FileId).HasName("deliverable_files_pkey");

            entity.ToTable("deliverable_files", "teammy");

            entity.HasIndex(e => e.SubmissionId, "ix_deliverable_files_submission");

            entity.Property(e => e.FileId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.FileName).HasMaxLength(255);
            entity.Property(e => e.StorageKey).HasMaxLength(200);
            entity.Property(e => e.ContentType).HasMaxLength(100);

            entity.HasOne(d => d.Submission).WithMany(p => p.Files)
                .HasForeignKey(d => d.SubmissionId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("deliverable_files_submission_id_fkey");
        });

        modelBuilder.Entity<ScheduleSessionLecturer>(entity =>
        {
            entity.HasKey(e => new { e.SessionId, e.LecturerId }).HasName("schedule_session_lecturers_pkey");

            entity.ToTable("schedule_session_lecturers", "teammy");

            entity.HasIndex(e => e.LecturerId, "ix_schedule_session_lecturers_lecturer");

            entity.HasOne(d => d.Session).WithMany(p => p.Lecturers)
                .HasForeignKey(d => d.SessionId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("schedule_session_lecturers_session_id_fkey");

            entity.HasOne(d => d.Lecturer).WithMany()
                .HasForeignKey(d => d.LecturerId)
                .HasConstraintName("schedule_session_lecturers_lecturer_id_fkey");
        });

        modelBuilder.Entity<Invitation>(entity =>
        {
            entity.HasKey(e => e.InvitationId).HasName("invitations_pkey");

            entity.ToTable("invitations", "teammy");

            entity.Property(e => e.InvitationId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("pending");

            entity.HasOne(d => d.Group).WithMany(p => p.Invitations)
                .HasForeignKey(d => d.GroupId)
                .HasConstraintName("fk_invitations_group");

            entity.HasOne(d => d.Topic).WithMany(p => p.Invitations)
                .HasForeignKey(d => d.TopicId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("invitations_topic_id_fkey");

            entity.HasOne(d => d.InvitedByNavigation).WithMany(p => p.InvitationInvitedByNavigations)
                .HasForeignKey(d => d.InvitedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("invitations_invited_by_fkey");

            entity.HasOne(d => d.InviteeUser).WithMany(p => p.InvitationinviteeUsers)
                .HasForeignKey(d => d.InviteeUserId)
                .HasConstraintName("invitations_invitee_user_id_fkey");
        });

        modelBuilder.Entity<Major>(entity =>
        {
            entity.HasKey(e => e.MajorId).HasName("majors_pkey");

            entity.ToTable("majors", "teammy");

            entity.HasIndex(e => e.MajorName, "majors_major_name_key").IsUnique();

            entity.Property(e => e.MajorId).HasDefaultValueSql("NEWID()");
        });

        modelBuilder.Entity<Message>(entity =>
        {
            entity.HasKey(e => e.MessageId).HasName("messages_pkey");

            entity.ToTable("messages", "teammy");

            entity.HasIndex(e => new { e.ChatSessionId, e.CreatedAt }, "ix_messages_session_created").IsDescending(false, true);

            entity.Property(e => e.MessageId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.IsPinned).HasDefaultValue(false);
            entity.Property(e => e.IsDeleted).HasDefaultValue(false);

            entity.HasOne(d => d.ChatSession).WithMany(p => p.Messages)
                .HasForeignKey(d => d.ChatSessionId)
                .HasConstraintName("messages_chat_session_id_fkey");

            entity.HasOne(d => d.Sender).WithMany(p => p.Messages)
                .HasForeignKey(d => d.SenderId)
                .HasConstraintName("messages_sender_id_fkey");

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(d => d.PinnedBy)
                .HasConstraintName("messages_pinned_by_fkey");

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(d => d.DeletedBy)
                .HasConstraintName("messages_deleted_by_fkey");
        });

        modelBuilder.Entity<Milestone>(entity =>
        {
            entity.HasKey(e => e.MilestoneId).HasName("milestones_pkey");

            entity.ToTable("milestones", "teammy");

            entity.HasIndex(e => e.TargetDate, "ix_milestones_target_date");

            entity.HasIndex(e => new { e.GroupId, e.Status }, "ix_milestones_group_status");

            entity.Property(e => e.MilestoneId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("planned");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.MilestoneCreatedBies)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("milestones_created_by_fkey");

            entity.HasOne(d => d.Group).WithMany(p => p.Milestones)
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("milestones_group_id_fkey");
        });

        modelBuilder.Entity<MilestoneItem>(entity =>
        {
            entity.HasKey(e => e.MilestoneItemId).HasName("milestone_items_pkey");

            entity.ToTable("milestone_items", "teammy");

            entity.HasIndex(e => e.BacklogItemId, "ux_milestone_items_backlog").IsUnique();

            entity.HasIndex(e => new { e.MilestoneId, e.BacklogItemId }, "milestone_items_milestone_id_backlog_item_id_key").IsUnique();

            entity.Property(e => e.MilestoneItemId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.AddedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.BacklogItem).WithMany(p => p.MilestoneItems)
                .HasForeignKey(d => d.BacklogItemId)
                .HasConstraintName("milestone_items_backlog_item_id_fkey");

            entity.HasOne(d => d.Milestone).WithMany(p => p.MilestoneItems)
                .HasForeignKey(d => d.MilestoneId)
                .HasConstraintName("milestone_items_milestone_id_fkey");
        });

        modelBuilder.Entity<VwStudentsPool>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_students_pool", "teammy");
        });

        modelBuilder.Entity<RecruitmentPost>(entity =>
        {
            entity.HasKey(e => e.PostId).HasName("recruitment_posts_pkey");

            entity.ToTable("recruitment_posts", "teammy");

            entity.HasIndex(e => e.GroupId);
            entity.HasIndex(e => e.GroupId, OpenGroupPostIndex)
                .IsUnique()
                .HasFilter("[post_type] = 'group_hiring' AND [status] = 'open'");

            entity.HasIndex(e => new { e.SemesterId, e.Status, e.PostType }, "ix_posts_semester_status_type");

            entity.Property(e => e.PostId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("open");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Group).WithMany(p => p.RecruitmentPosts)
                .HasForeignKey(d => d.GroupId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("recruitment_posts_group_id_fkey");

            entity.HasOne(d => d.Major).WithMany(p => p.RecruitmentPosts)
                .HasForeignKey(d => d.MajorId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("recruitment_posts_major_id_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.RecruitmentPosts)
                .HasForeignKey(d => d.SemesterId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("recruitment_posts_semester_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.RecruitmentPosts)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("recruitment_posts_user_id_fkey");
        });

        modelBuilder.Entity<Permission>(entity =>
        {
            entity.HasKey(e => e.PermissionKey).HasName("permissions_pkey");

            entity.ToTable("permissions", "teammy");

            entity.Property(e => e.PermissionKey).HasMaxLength(100);
            entity.Property(e => e.Module).HasMaxLength(100);
            entity.Property(e => e.Name).HasMaxLength(200);
            entity.Property(e => e.Description).HasMaxLength(500);
        });

        modelBuilder.Entity<RolePermission>(entity =>
        {
            entity.HasKey(e => new { e.RoleId, e.PermissionKey }).HasName("role_permissions_pkey");

            entity.ToTable("role_permissions", "teammy");

            entity.Property(e => e.PermissionKey).HasMaxLength(100);

            entity.HasOne(d => d.Role).WithMany(p => p.RolePermissions)
                .HasForeignKey(d => d.RoleId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("role_permissions_role_id_fkey");

            entity.HasOne(d => d.Permission).WithMany(p => p.RolePermissions)
                .HasForeignKey(d => d.PermissionKey)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("role_permissions_permission_key_fkey");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.RoleId).HasName("roles_pkey");

            entity.ToTable("roles", "teammy");

            entity.HasIndex(e => e.Name, "roles_name_key").IsUnique();

            entity.Property(e => e.RoleId).HasDefaultValueSql("NEWID()");
        });

        modelBuilder.Entity<Semester>(entity =>
        {
            entity.HasKey(e => e.SemesterId).HasName("semesters_pkey");

            entity.ToTable("semesters", "teammy");

            entity.HasIndex(e => new { e.Season, e.Year }, "uq_semesters_season_year").IsUnique();
            entity.HasIndex(e => e.IsActive, "ux_semesters_single_active")
                .IsUnique()
                .HasFilter("[is_active] = 1");

            entity.Property(e => e.SemesterId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.IsActive).HasDefaultValue(false);
        });

        modelBuilder.Entity<SemesterPolicy>(entity =>
        {
            entity.HasKey(e => e.SemesterId).HasName("semester_policy_pkey");

            entity.ToTable("semester_policy", "teammy");

            entity.Property(e => e.SemesterId).ValueGeneratedNever();
            entity.Property(e => e.DesiredGroupSizeMax).HasDefaultValue(DomainSemesterPolicy.DefaultGroupSizeMax);
            entity.Property(e => e.MaxGroupsPerMentor).HasDefaultValue(3);
            entity.Property(e => e.DesiredGroupSizeMin).HasDefaultValue(DomainSemesterPolicy.DefaultGroupSizeMin);

            entity.HasOne(d => d.Semester).WithOne(p => p.SemesterPolicy)
                .HasForeignKey<SemesterPolicy>(d => d.SemesterId)
                .HasConstraintName("semester_policy_semester_id_fkey");
        });

        modelBuilder.Entity<StudentSemester>(entity =>
        {
            entity.HasKey(e => new { e.UserId, e.SemesterId }).HasName("student_semesters_pkey");

            entity.ToTable("student_semesters", "teammy");

            entity.HasIndex(e => e.UserId, "ux_student_semesters_current")
                .IsUnique()
                .HasFilter("[is_current] = 1");

            entity.Property(e => e.IsCurrent).HasDefaultValue(false);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("student_semesters_user_id_fkey");

            entity.HasOne(d => d.Semester).WithMany()
                .HasForeignKey(d => d.SemesterId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("student_semesters_semester_id_fkey");
        });

        modelBuilder.Entity<SkillAlias>(entity =>
        {
            entity.HasKey(e => e.Alias).HasName("skill_aliases_pkey");

            entity.ToTable("skill_aliases", "teammy");

            entity.Property(e => e.Alias).HasMaxLength(100);
            entity.Property(e => e.Token).HasMaxLength(100);

            entity.HasOne(d => d.TokenNavigation).WithMany(p => p.SkillAliases)
                .HasForeignKey(d => d.Token)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("skill_aliases_token_fkey");
        });

        modelBuilder.Entity<SkillDictionary>(entity =>
        {
            entity.HasKey(e => e.Token).HasName("skill_dictionary_pkey");

            entity.ToTable("skill_dictionary", "teammy");

            entity.Property(e => e.Token).HasMaxLength(100);
        });

        modelBuilder.Entity<TaskItem>(entity =>
        {
            entity.HasKey(e => e.TaskId).HasName("tasks_pkey");

            entity.ToTable("tasks", "teammy");

            entity.HasIndex(e => new { e.ColumnId, e.SortOrder }, "idx_tasks_column_sort");

            entity.HasIndex(e => e.BacklogItemId, "ux_tasks_backlog_item")
                .IsUnique()
                .HasFilter("[backlog_item_id] IS NOT NULL");

            entity.Property(e => e.TaskId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.SortOrder).HasPrecision(20, 6);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Column).WithMany(p => p.Tasks)
                .HasForeignKey(d => d.ColumnId)
                .OnDelete(DeleteBehavior.ClientNoAction)
                .HasConstraintName("tasks_column_id_fkey");

            entity.HasOne(d => d.Group).WithMany(p => p.Tasks)
                .HasForeignKey(d => d.GroupId)
                .HasConstraintName("tasks_group_id_fkey");

            entity.HasOne(d => d.BacklogItem).WithMany(p => p.Tasks)
                .HasForeignKey(d => d.BacklogItemId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("tasks_backlog_item_id_fkey");
        });

        modelBuilder.Entity<TaskAssignment>(entity =>
        {
            entity.HasKey(e => e.TaskAssignmentId).HasName("task_assignments_pkey");

            entity.ToTable("task_assignments", "teammy");

            entity.HasIndex(e => new { e.TaskId, e.UserId }, "task_assignments_task_id_user_id_key").IsUnique();

            entity.Property(e => e.TaskAssignmentId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.AssignedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Task).WithMany(p => p.TaskAssignments)
                .HasForeignKey(d => d.TaskId)
                .HasConstraintName("task_assignments_task_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.TaskAssignments)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("task_assignments_user_id_fkey");
        });

        modelBuilder.Entity<Topic>(entity =>
        {
            entity.HasKey(e => e.TopicId).HasName("topics_pkey");

            entity.ToTable("topics", "teammy");

            entity.HasIndex(e => new { e.SemesterId, e.Title }, "topics_semester_id_title_key").IsUnique();

            entity.Property(e => e.TopicId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("open");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.Topics)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("topics_created_by_fkey");

            entity.HasOne(d => d.Major).WithMany(p => p.Topics)
                .HasForeignKey(d => d.MajorId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("topics_major_id_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.Topics)
                .HasForeignKey(d => d.SemesterId)
                .HasConstraintName("topics_semester_id_fkey");

            entity.HasMany(d => d.Mentors).WithMany(p => p.TopicsNavigation)
                .UsingEntity<Dictionary<string, object>>(
                    "topics_mentor",
                    r => r.HasOne<User>().WithMany()
                        .HasForeignKey("mentor_id")
                        .HasConstraintName("topics_mentor_mentor_id_fkey"),
                    l => l.HasOne<Topic>().WithMany()
                        .HasForeignKey("topic_id")
                        .HasConstraintName("topics_mentor_topic_id_fkey"),
                    j =>
                    {
                        j.HasKey("topic_id", "mentor_id").HasName("topics_mentor_pkey");
                        j.ToTable("topics_mentor", "teammy");
                    });
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("users_pkey");

            entity.ToTable("users", "teammy");

            entity.HasIndex(e => e.Email, "users_email_key").IsUnique();

            entity.Property(e => e.UserId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Email).HasMaxLength(320);
            entity.Property(e => e.PasswordHash).HasMaxLength(256);
            entity.Property(e => e.EmailVerified).HasDefaultValue(false);
            entity.Property(e => e.SecurityStamp).HasDefaultValueSql("(NEWID())");
            entity.Property(e => e.MustChangePassword).HasDefaultValue(false);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.SkillsCompleted).HasDefaultValue(false);
            entity.Property(e => e.StudentCode).HasMaxLength(30).UseCollation("Latin1_General_100_CI_AS_KS_WS_SC");
            entity.HasIndex(e => e.StudentCode, StudentCodeIndex).IsUnique().HasFilter("[student_code] IS NOT NULL");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.Major).WithMany(p => p.Users)
                .HasForeignKey(d => d.MajorId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("users_major_id_fkey");
        });

        modelBuilder.Entity<ActivityRecipient>(entity =>
        {
            entity.ToTable("activity_notification_recipients", "teammy");
            entity.HasKey(r => new { r.UserId, r.ActivityId });
            entity.HasOne(r => r.Activity).WithMany().HasForeignKey(r => r.ActivityId);
            entity.HasOne<User>().WithMany().HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<BannedTerm>(entity =>
        {
            entity.ToTable("banned_terms", "teammy");
            entity.HasKey(t => t.Id);
            entity.HasIndex(t => new { t.Term, t.Language }).IsUnique();
            entity.Property(t => t.Term).HasMaxLength(120);
            entity.Property(t => t.Language).HasMaxLength(2);
            entity.Property(t => t.Severity).HasMaxLength(5);
            entity.HasOne<User>().WithMany().HasForeignKey(t => t.CreatedBy).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<UserSanction>(entity =>
        {
            entity.ToTable("user_sanctions", "teammy");
            entity.HasKey(s => s.Id);
            entity.HasIndex(s => new { s.UserId, s.Type, s.RevokedAt, s.EndsAt });
            entity.Property(s => s.Type).HasMaxLength(10);
            entity.Property(s => s.Reason).HasMaxLength(500);
            entity.Property(s => s.RevokeReason).HasMaxLength(500);
            entity.HasOne<User>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<UserReport>().WithMany().HasForeignKey(s => s.ReportId).OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<User>().WithMany().HasForeignKey(s => s.CreatedBy).OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<User>().WithMany().HasForeignKey(s => s.RevokedBy).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<UserReport>(entity =>
        {
            entity.HasKey(e => e.ReportId).HasName("user_reports_pkey");

            entity.ToTable("user_reports", "teammy");
            entity.HasOne<User>().WithMany().HasForeignKey(r => r.TargetUserId).OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<User>().WithMany().HasForeignKey(r => r.ResolvedBy).OnDelete(DeleteBehavior.NoAction);
            entity.Property<Guid?>("ReportedUserId").HasComputedColumnSql(
                "CASE WHEN [target_type] = N'user' THEN [target_id] END", stored: true);
            entity.HasOne<User>().WithMany().HasForeignKey("ReportedUserId").OnDelete(DeleteBehavior.NoAction);

            entity.HasIndex(e => new { e.Status, e.CreatedAt }, "ix_reports_status").IsDescending(false, true);

            entity.HasIndex(e => new { e.TargetType, e.TargetId }, "ix_reports_target");
            entity.HasIndex(e => new { e.ReporterId, e.TargetType, e.TargetId }).IsUnique().HasFilter("[source] = N'user'");
            entity.HasIndex(e => new { e.TargetUserId, e.SemesterId });
            entity.Property(e => e.Source).HasMaxLength(8).HasDefaultValue("user");
            entity.Property(e => e.Resolution).HasMaxLength(20);
            entity.Property(e => e.ResolutionNote).HasMaxLength(500);

            entity.Property(e => e.ReportId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(e => e.Status).HasDefaultValue("open");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.AssignedToNavigation).WithMany(p => p.UserReportAssignedToNavigations)
                .HasForeignKey(d => d.AssignedTo)
                .HasConstraintName("user_reports_assigned_to_fkey");

            entity.HasOne(d => d.Reporter).WithMany(p => p.UserReportreporters)
                .HasForeignKey(d => d.ReporterId)
                .HasConstraintName("user_reports_reporter_id_fkey");

            entity.HasOne(d => d.Semester).WithMany(p => p.UserReports)
                .HasForeignKey(d => d.SemesterId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("user_reports_semester_id_fkey");
        });

        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.HasKey(e => e.UserRoleId).HasName("user_roles_pkey");

            entity.ToTable("user_roles", "teammy");

            entity.HasIndex(e => new { e.UserId, e.RoleId }, "user_roles_user_id_role_id_key").IsUnique();
            entity.HasIndex(e => e.UserId, "ux_user_roles_single_role").IsUnique();

            entity.Property(e => e.UserRoleId).HasDefaultValueSql("NEWID()");

            entity.HasOne(d => d.Role).WithMany(p => p.UserRoles)
                .HasForeignKey(d => d.RoleId)
                .HasConstraintName("user_roles_role_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.UserRoles)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("user_roles_user_id_fkey");
        });

        OnModelCreatingPartial(modelBuilder);
        UseSnakeCaseColumnNames(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);

    // Property C# đặt PascalCase nhưng cột trong database giữ snake_case (TaskId -> task_id).
    private static void UseSnakeCaseColumnNames(ModelBuilder modelBuilder)
    {
        foreach (var entity in modelBuilder.Model.GetEntityTypes())
            foreach (var property in entity.GetProperties())
                property.SetColumnName(ToSnakeCase(property.Name));
    }

    private static string ToSnakeCase(string name)
    {
        var sb = new StringBuilder(name.Length + 8);
        for (var i = 0; i < name.Length; i++)
        {
            if (i > 0 && char.IsUpper(name[i])) sb.Append('_');
            sb.Append(char.ToLowerInvariant(name[i]));
        }
        return sb.ToString();
    }
}
