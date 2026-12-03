namespace Teammy.Application.Dashboard.Dtos;

public sealed record SystemDashboardDto(int TotalUsers, int ActiveAccounts, int DisabledAccounts, int LockedAccounts, int SuccessfulLogins7Days, long UnhandledErrorsSinceStartup = 0);
