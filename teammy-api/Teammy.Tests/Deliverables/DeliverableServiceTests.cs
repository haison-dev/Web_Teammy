using Microsoft.Extensions.Logging.Abstractions;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Deliverables.Dtos;
using Teammy.Application.Deliverables.Services;
using Teammy.Application.Groups.Dtos;
using Teammy.Tests.Meetings;

namespace Teammy.Tests.Deliverables;

public sealed class DeliverableServiceTests
{
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid OtherGroupId = Guid.NewGuid();
    private static readonly Guid SemesterId = Guid.NewGuid();
    private static readonly Guid RequirementId = Guid.NewGuid();
    private static readonly Guid SubmissionId = Guid.NewGuid();
    private static readonly Guid LeaderId = Guid.NewGuid();

    private sealed class InlineUnitOfWork : IUnitOfWork
    {
        public Task ExecuteAsync(Func<Task> action, CancellationToken ct) => action();
        public Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct) => action();
    }

    private sealed class Env
    {
        public string Kind = "file";
        public bool AllowResubmit = true;
        public bool IsLeader = true;
        public bool CanView = true;
        public string GroupStatus = "active";
        public bool HasSubmission;
        public int SubmissionCount;
        public Guid RequirementSemesterId = SemesterId;
        public Guid GroupSemesterId = SemesterId;
        public int Added;
        public bool Deleted;

        private DeliverableRequirementDto Requirement => new(RequirementId, Guid.NewGuid(), "Review 1", "Báo cáo", Kind, null,
            DateTime.UtcNow.AddDays(1), AllowResubmit, 1, SubmissionCount);

        public DeliverableService Service() => new(
            Stub<IDeliverableQueries>.Create(
                ("GetRequirementAsync", _ => new DeliverableRequirementRecord(Requirement, RequirementSemesterId)),
                ("HasSubmissionAsync", _ => HasSubmission),
                ("GetSubmissionAsync", _ => new DeliverableSubmissionDto(SubmissionId, 1, LeaderId, "Trưởng nhóm", DateTime.UtcNow, null, null, false, [])),
                ("FindFileAsync", _ => new DeliverableFileRecord(Guid.NewGuid(), OtherGroupId, "key.pdf", "bao-cao.pdf", "application/pdf"))),
            Stub<IDeliverableRepository>.Create(
                ("AddSubmissionAsync", _ => { Added++; return SubmissionId; }),
                ("DeleteRequirementAsync", _ => { Deleted = true; return null; })),
            Stub<IScheduleQueries>.Create(),
            Stub<ISemesterReadOnlyQueries>.Create(),
            Stub<IGroupReadOnlyQueries>.Create(("GetGroupAsync", _ => new GroupDetailDto(GroupId, GroupSemesterId, "Nhóm A", null, GroupStatus, 6, null, null, 4, null, null))),
            Stub<IGroupAccessQueries>.Create(
                ("IsLeaderAsync", _ => IsLeader),
                ("CanViewWorkspaceAsync", _ => CanView),
                ("ListParticipantUserIdsAsync", _ => (IReadOnlyList<Guid>)[LeaderId])),
            Stub<IFileStorage>.Create(("SaveAsync", _ => "key.pdf"), ("DeleteAsync", _ => null)),
            new InlineUnitOfWork(),
            Stub<IActivityLogService>.Create(("LogAsync", _ => null)),
            NullLogger<DeliverableService>.Instance);
    }

    private static SubmitDeliverableInput Input(string? link = null, int files = 0)
        => new(null, link, Enumerable.Range(0, files)
            .Select(_ => new DeliverableUploadFile("bao-cao.pdf", "application/pdf", 10, new MemoryStream([1, 2, 3]))).ToList());

    [Fact]
    public async Task Submit_NotLeader_Forbidden()
    {
        var env = new Env { IsLeader = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(files: 1), default));
        Assert.Equal(0, env.Added);
    }

    [Fact]
    public async Task Submit_ResubmitNotAllowed_Conflict()
    {
        var env = new Env { AllowResubmit = false, HasSubmission = true };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(files: 1), default));
        Assert.Equal(0, env.Added);
    }

    [Theory]
    [InlineData("file", "https://example.com/a", 0)]
    [InlineData("file", "https://example.com/a", 1)]
    [InlineData("link", null, 0)]
    [InlineData("link", "https://example.com/a", 1)]
    [InlineData("any", null, 0)]
    [InlineData("any", "http://example.com/a", 0)]
    public async Task Submit_ContentNotMatchingKind_BadRequest(string kind, string? link, int files)
    {
        var env = new Env { Kind = kind };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(link, files), default));
        Assert.Equal(0, env.Added);
    }

    [Fact]
    public async Task Submit_ValidFile_Saves()
    {
        var env = new Env();
        var result = await env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(files: 1), default);
        Assert.Equal(SubmissionId, result.SubmissionId);
        Assert.Equal(1, env.Added);
    }

    [Fact]
    public async Task Submit_GroupOfAnotherSemester_NotFound()
    {
        var env = new Env { GroupSemesterId = Guid.NewGuid() };
        await Assert.ThrowsAsync<NotFoundException>(() => env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(files: 1), default));
        Assert.Equal(0, env.Added);
    }

    [Fact]
    public async Task OpenFile_OfAnotherGroup_NotFound()
    {
        var env = new Env();
        await Assert.ThrowsAsync<NotFoundException>(() => env.Service().OpenFileAsync(GroupId, Guid.NewGuid(), LeaderId, default));
    }

    [Fact]
    public async Task ListForGroup_Outsider_Forbidden()
    {
        var env = new Env { CanView = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().ListForGroupAsync(GroupId, Guid.NewGuid(), default));
    }

    [Fact]
    public async Task OpenFile_Outsider_Forbidden()
    {
        var env = new Env { CanView = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().OpenFileAsync(GroupId, Guid.NewGuid(), Guid.NewGuid(), default));
    }

    [Fact]
    public async Task Submit_ClosedGroup_Conflict()
    {
        var env = new Env { GroupStatus = "closed" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SubmitAsync(GroupId, RequirementId, LeaderId, Input(files: 1), default));
        Assert.Equal(0, env.Added);
    }

    [Fact]
    public async Task UpdateRequirement_ChangeKindWithSubmissions_Conflict()
    {
        var env = new Env { Kind = "file", SubmissionCount = 1 };
        var req = new DeliverableRequirementRequest { Name = "Báo cáo", Kind = "link", DueUtc = DateTime.UtcNow.AddDays(1) };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateRequirementAsync(RequirementId, req, default));
    }

    [Fact]
    public async Task CreateAndUpdateRequirement_MissingDueUtc_BadRequest()
    {
        var env = new Env();
        var req = new DeliverableRequirementRequest { Name = "Báo cáo", Kind = "file" };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateRequirementAsync(Guid.NewGuid(), req, default));
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().UpdateRequirementAsync(RequirementId, req, default));
    }

    [Fact]
    public async Task DeleteRequirement_WithSubmissions_Conflict()
    {
        var env = new Env { SubmissionCount = 2 };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().DeleteRequirementAsync(RequirementId, default));
        Assert.False(env.Deleted);
    }

    [Fact]
    public async Task DeleteRequirement_WithoutSubmissions_Deletes()
    {
        var env = new Env();
        await env.Service().DeleteRequirementAsync(RequirementId, default);
        Assert.True(env.Deleted);
    }
}
