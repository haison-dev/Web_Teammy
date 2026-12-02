using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence;

public partial class AppDbContext
{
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
        modelBuilder.Entity<invitation>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<invitation>()
            .HasIndex(e => new { e.group_id, e.invitee_user_id }, "ux_invite_pending_per_user")
            .IsUnique()
            .HasFilter("[status] = 'pending'");

        // Bảng có trigger: EF Core không được dùng mệnh đề OUTPUT khi lưu.
        modelBuilder.Entity<group>().ToTable(t => t.HasTrigger("trg_groups_topic_rules"));
        modelBuilder.Entity<group_member>().ToTable(t => t.HasTrigger("trg_group_members_rules"));
        modelBuilder.Entity<candidate>().ToTable(t => t.HasTrigger("trg_candidates_post_type"));
    }

    // Cột dùng trong index, index có điều kiện hoặc ràng buộc CHECK không được là nvarchar(max).
    private static void ApplyColumnLengths(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<chat_session>().Property(e => e.type).HasMaxLength(32);
        modelBuilder.Entity<group_member>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<recruitment_post>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<recruitment_post>().Property(e => e.post_type).HasMaxLength(32);
        modelBuilder.Entity<backlog_item>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<milestone>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<user_report>().Property(e => e.status).HasMaxLength(32);
        modelBuilder.Entity<user_report>().Property(e => e.target_type).HasMaxLength(32);
    }

    // SQL Server không cho phép hai đường xóa dây chuyền cùng dẫn tới một bảng.
    // Chỉ giữ cascade ở database cho các chuỗi thuộc về nhóm, bài đăng, bảng công việc, phiên chat.
    // Liên kết còn lại là NO ACTION, repository tự dọn dữ liệu trước khi xóa.
    private static void ApplyDeleteRules(ModelBuilder modelBuilder)
    {
        // Ứng dụng chỉ vô hiệu hóa người dùng và không bao giờ xóa học kỳ.
        var keepCascade = new[] { typeof(user_role), typeof(student_semester), typeof(semester_policy) };
        foreach (var foreignKey in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
        {
            var principal = foreignKey.PrincipalEntityType.ClrType;
            if ((principal == typeof(user) || principal == typeof(semester))
                && !keepCascade.Contains(foreignKey.DeclaringEntityType.ClrType))
            {
                foreignKey.DeleteBehavior = DeleteBehavior.ClientSetNull;
            }
        }

        NoAction<user, major>(modelBuilder, nameof(user.major_id));
        NoAction<topic, major>(modelBuilder, nameof(topic.major_id));
        NoAction<group, major>(modelBuilder, nameof(group.major_id));
        NoAction<recruitment_post, major>(modelBuilder, nameof(recruitment_post.major_id));
        NoAction<user, position_list>(modelBuilder, nameof(user.desired_position_id));
        NoAction<group, topic>(modelBuilder, nameof(group.topic_id));
        NoAction<invitation, topic>(modelBuilder, nameof(invitation.topic_id));
        NoAction<task, group>(modelBuilder, nameof(task.group_id));
        NoAction<task, backlog_item>(modelBuilder, nameof(task.backlog_item_id));
        NoAction<milestone_item, backlog_item>(modelBuilder, nameof(milestone_item.backlog_item_id));
        NoAction<candidate, group>(modelBuilder, nameof(candidate.applicant_group_id));
        NoAction<chat_session_read, message>(modelBuilder, nameof(chat_session_read.last_read_message_id));

        // Giữ lại lịch sử hoạt động khi xóa nhóm.
        ForeignKey<activity_log, group>(modelBuilder, nameof(activity_log.group_id)).DeleteBehavior = DeleteBehavior.SetNull;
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
        Check<role>(modelBuilder, "ck_roles_name", "[name] IN ('admin','moderator','mentor','student')");
        Check<semester_policy>(modelBuilder, "ck_semester_policy_size", "[desired_group_size_min] > 0 AND [desired_group_size_max] >= 2");
        Check<topic>(modelBuilder, "ck_topics_status", "[status] IN ('open','closed','archived')");
        Check<group>(modelBuilder, "ck_groups_status", "[status] IN ('recruiting','active','pending_close','closed')");
        Check<group>(modelBuilder, "ck_groups_max_members", "[max_members] > 0");
        Check<group_member>(modelBuilder, "ck_group_members_status", "[status] IN ('pending','member','leader','left','removed','failed','completed')");
        Check<group_feedback>(modelBuilder, "ck_group_feedback_status", "[status] IN ('submitted','acknowledged','follow_up_requested','resolved')");
        Check<recruitment_post>(modelBuilder, "ck_recruitment_posts_status", "[status] IN ('open','closed','expired')");
        Check<recruitment_post>(modelBuilder, "ck_recruitment_posts_kind",
            "([post_type] = 'group_hiring' AND [group_id] IS NOT NULL AND [user_id] IS NULL) OR ([post_type] = 'individual' AND [user_id] IS NOT NULL AND [group_id] IS NULL)");
        Check<candidate>(modelBuilder, "ck_candidates_status", "[status] IN ('pending','accepted','rejected','withdrawn','expired')");
        Check<invitation>(modelBuilder, "ck_invitations_status", "[status] IN ('pending','accepted','rejected','expired','revoked')");
        Check<backlog_item>(modelBuilder, "ck_backlog_items_status", "[status] IN ('planned','ready','in_progress','blocked','completed','archived')");
        Check<milestone>(modelBuilder, "ck_milestones_status", "[status] IN ('planned','in_progress','completed','blocked','archived','slipped')");
        Check<chat_session>(modelBuilder, "ck_chat_sessions_type", "[type] IN ('dm','group','project')");
        Check<announcement>(modelBuilder, "ck_announcements_scope",
            "[scope] IN ('global','semester','role','group','groups_without_topic','groups_understaffed','students_without_group')");
        Check<user_report>(modelBuilder, "ck_user_reports_status", "[status] IN ('open','in_progress','resolved','dismissed')");
        Check<user_report>(modelBuilder, "ck_user_reports_target_type", "[target_type] IN ('post','message','task_comment','user','file')");
    }

    private static void Check<TEntity>(ModelBuilder modelBuilder, string name, string sql) where TEntity : class
        => modelBuilder.Entity<TEntity>().ToTable(t => t.HasCheckConstraint(name, sql));
}
