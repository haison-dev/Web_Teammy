using System.Reflection;

namespace Teammy.Tests.Meetings;

/// <summary>Giả lập interface bằng bảng "tên method -> hàm trả về", method không khai báo sẽ báo lỗi để test không chạy nhầm.</summary>
public class Stub<T> : DispatchProxy where T : class
{
    private Dictionary<string, Func<object?[], object?>> handlers = [];

    public static T Create(params (string Method, Func<object?[], object?> Handler)[] methods)
    {
        var proxy = Create<T, Stub<T>>();
        ((Stub<T>)(object)proxy).handlers = methods.ToDictionary(m => m.Method, m => m.Handler);
        return proxy;
    }

    protected override object? Invoke(MethodInfo? targetMethod, object?[]? args)
    {
        var method = targetMethod!;
        var returnType = method.ReturnType;
        if (!handlers.TryGetValue(method.Name, out var handler))
        {
            if (returnType == typeof(Task)) return Task.CompletedTask;
            throw new NotImplementedException($"Chưa giả lập {typeof(T).Name}.{method.Name}.");
        }

        var value = handler(args ?? []);
        if (returnType == typeof(Task)) return Task.CompletedTask;
        if (returnType.IsGenericType && returnType.GetGenericTypeDefinition() == typeof(Task<>))
            return typeof(Task).GetMethod(nameof(Task.FromResult))!.MakeGenericMethod(returnType.GetGenericArguments()[0]).Invoke(null, [value]);
        return value;
    }
}
