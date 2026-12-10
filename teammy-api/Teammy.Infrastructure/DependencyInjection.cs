using Microsoft.EntityFrameworkCore;
using Teammy.Application.Moderation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Auth;
using Teammy.Infrastructure.Excel;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Repositories;
using Teammy.Infrastructure.Topics;
using Teammy.Infrastructure.Reports;
using Teammy.Infrastructure.Jobs;
namespace Teammy.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Default");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("Chưa cấu hình ConnectionStrings:Default.");

        services.AddDbContext<AppDbContext>(opt =>
            opt.UseSqlServer(connectionString, b => b.MigrationsAssembly("Teammy.Infrastructure")));

        services.AddSingleton<IPasswordService, PasswordService>();
        services.AddScoped<DevelopmentSeeder>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        services.AddScoped<INetworkOutageRepository, NetworkOutageRepository>();
        services.AddScoped<IActivityLogRepository, ActivityLogRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IUserReadOnlyQueries, UserReadOnlyQueries>();
        services.AddScoped<IUserWriteRepository, UserWriteRepository>();
        services.AddScoped<IStudentSemesterReadOnlyQueries, StudentSemesterReadOnlyQueries>();
        services.AddScoped<IStudentSemesterWriteRepository, StudentSemesterWriteRepository>();

        // Nhóm
        services.AddScoped<IGroupRepository, GroupRepository>();
        services.AddScoped<IGroupInterventionRepository, GroupInterventionRepository>();
        services.AddScoped<IGroupReadOnlyQueries, GroupReadOnlyQueries>();
        services.AddScoped<IMentorRequestRepository, MentorRequestRepository>();
        services.AddScoped<IMentorRequestQueries, MentorRequestQueries>();
        services.AddScoped<IDeliverableRepository, DeliverableRepository>();
        services.AddScoped<IDeliverableQueries, DeliverableQueries>();
        services.AddScoped<IMeetingQueries, MeetingQueries>();
        services.AddScoped<IMeetingRepository, MeetingRepository>();
        services.AddScoped<IScheduleQueries, ScheduleQueries>();
        services.AddScoped<IScheduleRepository, ScheduleRepository>();

        // Bài tuyển thành viên và bài hồ sơ
        services.AddScoped<IRecruitmentPostRepository, RecruitmentPostRepository>();
        services.AddScoped<IRecruitmentPostReadOnlyQueries, RecruitmentPostReadOnlyQueries>();
        services.AddScoped<IChatRepository, ChatRepository>();
        services.AddScoped<IDashboardReadOnlyQueries, DashboardReadOnlyQueries>();

        // Lời mời
        services.AddScoped<IInvitationRepository, InvitationRepository>();
        services.AddScoped<IInvitationReadOnlyQueries, InvitationReadOnlyQueries>();

        // Import Excel
        services.AddScoped<IUserSpreadsheetImporter, ExcelUserImportService>();
        services.AddSingleton<ISpreadsheetService, SpreadsheetService>();

        // Đề tài
        services.AddScoped<ITopicReadOnlyQueries, TopicReadOnlyQueries>();
        services.AddScoped<ITopicWriteRepository, TopicWriteRepository>();
        services.AddScoped<ITopicImportPackageReader, TopicRegistrationPackageReader>();
        services.AddScoped<IMentorLookupService, MentorLookupService>();
        services.AddScoped<ITopicMentorService, TopicMentorService>();

        // Vai trò
        services.AddScoped<IRoleReadOnlyQueries, RoleReadOnlyQueries>();
        services.AddScoped<IPermissionRepository, PermissionRepository>();
        services.AddHostedService<PermissionCatalogSynchronizer>();

        // Chuyên ngành
        services.AddScoped<IMajorReadOnlyQueries, MajorReadOnlyQueries>();
        services.AddScoped<IMajorWriteRepository, MajorWriteRepository>();

        // Vị trí
        services.AddScoped<IPositionReadOnlyQueries, PositionReadOnlyQueries>();
        services.AddScoped<IPositionWriteRepository, PositionWriteRepository>();

        // Học kỳ
        services.AddScoped<ISemesterWriteRepository, SemesterWriteRepository>();

        // Kanban
        services.AddScoped<IKanbanReadOnlyQueries, KanbanReadOnlyQueries>();
        services.AddScoped<IKanbanRepository, KanbanRepository>();
        services.AddScoped<ITaskFileRepository, TaskFileRepository>();
        services.AddSingleton<IFileStorage, Teammy.Infrastructure.Storage.LocalFileStorage>();
        services.AddScoped<IGroupAccessQueries, GroupAccessQueries>();
        services.AddScoped<IGroupMonitoringQueries, GroupMonitoringQueries>();
        services.AddScoped<IMentorQueries, MentorQueries>();

        // Theo dõi tiến độ dự án
        services.AddScoped<IProjectTrackingReadOnlyQueries, ProjectTrackingReadOnlyQueries>();
        services.AddScoped<IProjectTrackingRepository, ProjectTrackingRepository>();

        // Học kỳ và quy định học kỳ
        services.AddScoped<ISemesterRepository, SemesterRepository>();
        services.AddScoped<ISemesterReadOnlyQueries, SemesterReadOnlyQueries>();

        // Kỹ năng
        services.AddScoped<ISkillDictionaryReadOnlyQueries, SkillDictionaryQueries>();
        services.AddScoped<ISkillDictionaryWriteRepository, SkillDictionaryWriteRepository>();

        // Thông báo
        services.AddScoped<IAnnouncementRepository, AnnouncementRepository>();
        services.AddScoped<IAnnouncementReadOnlyQueries, AnnouncementReadOnlyQueries>();
        services.AddScoped<IAnnouncementRecipientQueries, AnnouncementRecipientQueries>();

        services.AddScoped<IPlanningOverviewQueries, PlanningOverviewQueries>();
        services.AddScoped<IMatchingQueries, MatchingQueries>();

        // Báo cáo
        services.AddScoped<IReportExportService, ExcelReportExportService>();

        services.AddScoped<IActivityInboxRepository, ActivityInboxRepository>();
        services.AddScoped<IForumModerationRepository, ForumModerationRepository>();
        services.AddScoped<IContentModerationService, ContentModerationService>();
        services.AddHostedService<CloseTopicsOnSemesterEndJob>();
        return services;
    }
}
