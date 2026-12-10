using Microsoft.Extensions.DependencyInjection;
using Teammy.Application.Activity.Services;
using Teammy.Application.Announcements.Services;
using Teammy.Application.Auth.Services;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Chat.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Connectivity.Services;
using Teammy.Application.Dashboard.Services;
using Teammy.Application.Deliverables.Services;
using Teammy.Application.MentorRequests.Services;
using Teammy.Application.Groups.Services;
using Teammy.Application.Invitations.Services;
using Teammy.Application.Kanban.Services;
using Teammy.Application.Majors.Services;
using Teammy.Application.Meetings.Services;
using Teammy.Application.Schedule.Services;
using Teammy.Application.Mentors.Services;
using Teammy.Application.Positions.Services;
using Teammy.Application.Posts.Services;
using Teammy.Application.ProjectTracking.Services;
using Teammy.Application.Reports.Services;
using Teammy.Application.Semesters.Services;
using Teammy.Application.Matching.Services;
using Teammy.Application.Skills.Services;
using Teammy.Application.Todos.Services;
using Teammy.Application.Moderation.Services;
using Teammy.Application.Topics.Services;
using Teammy.Application.Users.Services;

namespace Teammy.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<INetworkOutageService, NetworkOutageService>();
        services.AddScoped<IActivityLogService, ActivityLogService>();
        services.AddScoped<IPermissionService, PermissionService>();
        services.AddScoped<IMentorDirectoryService, MentorDirectoryService>();
        services.AddScoped<IMeetingService, MeetingService>();
        services.AddScoped<IScheduleService, ScheduleService>();
        services.AddScoped<IAdminUserService, AdminUserService>();
        services.AddScoped<IAnnouncementPlanningOverviewService, AnnouncementPlanningOverviewService>();
        services.AddScoped<IAnnouncementService, AnnouncementService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ITemporaryPasswordService, TemporaryPasswordService>();
        services.AddScoped<IAccountAuditService, AccountAuditService>();
        services.AddScoped<IChatConversationService, ChatConversationService>();
        services.AddScoped<IChatSessionMessageService, ChatSessionMessageService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IActivityInboxService, ActivityInboxService>();
        services.AddScoped<IGroupChatService, GroupChatService>();
        services.AddScoped<IGroupPendingService, GroupPendingService>();
        services.AddScoped<IGroupService, GroupService>();
        services.AddScoped<GroupLifecycleService>();
        services.AddScoped<IGroupLifecycleService>(provider => provider.GetRequiredService<GroupLifecycleService>());
        services.AddScoped<IGroupScheduledTransitionsService>(provider => provider.GetRequiredService<GroupLifecycleService>());
        services.AddScoped<IGroupMonitoringService, GroupMonitoringService>();
        services.AddScoped<IGroupMembershipService, GroupMembershipService>();
        services.AddScoped<IGroupInterventionService, GroupInterventionService>();
        services.AddScoped<IGroupTopicMentorService, GroupTopicMentorService>();
        services.AddScoped<IWorkspaceWriteService, WorkspaceWriteService>();
        services.AddScoped<IInvitationService, InvitationService>();
        services.AddScoped<IKanbanService, KanbanService>();
        services.AddScoped<ITaskFileService, TaskFileService>();
        services.AddScoped<IMajorService, MajorService>();
        services.AddScoped<IMentorRequestService, MentorRequestService>();
        services.AddScoped<IDeliverableService, DeliverableService>();
        services.AddScoped<IPositionService, PositionService>();
        services.AddScoped<IProfilePostService, ProfilePostService>();
        services.AddScoped<IProjectTrackingService, ProjectTrackingService>();
        services.AddScoped<IRecruitmentPostService, RecruitmentPostService>();
        services.AddScoped<IRecommendationService, RecommendationService>();
        services.AddScoped<ITeamFormationService, TeamFormationService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<ISemesterService, SemesterService>();
        services.AddScoped<ISemesterStudentService, SemesterStudentService>();
        services.AddScoped<ISkillDictionaryService, SkillDictionaryService>();
        services.AddScoped<ITodoService, TodoService>();
        services.AddScoped<IForumModerationService, ForumModerationService>();
        services.AddScoped<ITopicService, TopicService>();
        services.AddScoped<ITopicImportService, TopicImportService>();
        services.AddScoped<IUserImportService, UserImportService>();
        services.AddScoped<IUserProfileService, UserProfileService>();
        return services;
    }
}
