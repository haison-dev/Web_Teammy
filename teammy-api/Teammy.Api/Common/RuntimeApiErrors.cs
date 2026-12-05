using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Common;

public sealed class RuntimeApiErrors : IApiErrorCounter
{
    private long count;

    public long UnhandledErrors => Interlocked.Read(ref count);

    public void Increment() => Interlocked.Increment(ref count);
}
