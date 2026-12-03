namespace Teammy.Api.Common;

public sealed class RuntimeApiErrors
{
    private long count;

    public long Count => Interlocked.Read(ref count);

    public void Increment() => Interlocked.Increment(ref count);
}
