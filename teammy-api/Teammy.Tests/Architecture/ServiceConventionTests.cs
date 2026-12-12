using System.Reflection;
using System.Runtime.CompilerServices;
using Microsoft.Extensions.DependencyInjection;
using Teammy.Application;

namespace Teammy.Tests.Architecture;

/// <summary>Kiểm tra quy chuẩn service của Application (QUY_CHUAN_BACKEND §4).</summary>
public sealed class ServiceConventionTests
{
    // Nợ kỹ thuật: service chưa đúng quy chuẩn §4 (ghi "Tên class: lý do"). Chỉ được co lại.
    private static readonly IReadOnlySet<string> KnownViolations = new HashSet<string>();

    [Fact]
    public void B5_MoiService_DungQuyChuan()
    {
        var violations = new List<string>();
        foreach (var type in ServiceClasses())
        {
            var name = type.Name;
            if (!type.IsSealed)
                violations.Add($"{name}: chưa khai báo sealed");

            if (!type.GetInterfaces().Any(i => i.Name == $"I{name}"))
                violations.Add($"{name}: không implement interface I{name}");

            foreach (var ctor in type.GetConstructors(BindingFlags.Public | BindingFlags.Instance))
                foreach (var p in ctor.GetParameters())
                    if (!p.ParameterType.IsInterface)
                        violations.Add($"{name}: tham số '{p.Name}' kiểu {p.ParameterType.Name} không phải interface");
        }

        var services = new ServiceCollection();
        services.AddApplication();
        violations.AddRange(FindRegistrationViolations(services, ServiceInterfaces(), ServiceClasses()));

        ArchitectureHelper.AssertNoNewViolations("B5 §4: service trong Teammy.Application", violations, KnownViolations);
    }

    [Fact]
    public void B5_LayKieuTrienKhai_PhatHienFactoryTraSaiClass()
    {
        var services = new ServiceCollection();
        services.AddScoped<IGoodService, GoodService>();
        services.AddScoped<WrongService>();
        services.AddScoped<GoodService>();
        services.AddScoped(typeof(IOtherService), p => p.GetRequiredService<WrongService>());
        services.AddScoped(typeof(IViaFactoryService), p => p.GetRequiredService<GoodService>());
        services.AddSingleton<IBadLifetimeService, BadLifetimeService>();
        services.AddScoped<IBadLifetimeService, BadLifetimeService>();
        services.AddScoped<IMissingService, MissingService>();
        services.AddScoped<IMissingService, MissingService>();

        var violations = FindRegistrationViolations(
            services,
            [typeof(IGoodService), typeof(IOtherService), typeof(IViaFactoryService), typeof(IBadLifetimeService), typeof(IMissingService), typeof(IUnregisteredService)],
            [typeof(GoodService), typeof(WrongService), typeof(BadLifetimeService), typeof(MissingService), typeof(OrphanService)]);

        // Factory trả WrongService cho IOtherService: WrongService không implement interface.
        Assert.Contains(violations, v => v.Contains("IOtherService") && v.Contains("không implement"));
        Assert.Contains(violations, v => v.Contains("IBadLifetimeService") && v.Contains("đúng 1 descriptor"));
        Assert.Contains(violations, v => v.Contains("IMissingService") && v.Contains("đúng 1 descriptor"));
        Assert.Contains(violations, v => v.Contains("IUnregisteredService") && v.Contains("đúng 1 descriptor"));
        Assert.Contains(violations, v => v.Contains("OrphanService") && v.Contains("không interface nào"));
        // Factory hợp lệ không bị báo lỗi.
        Assert.DoesNotContain(violations, v => v.Contains("IGoodService") || v.Contains("IViaFactoryService"));
    }

    [Fact]
    public void B5_FactoryTraClassKhongKhopTenInterface_BiBaoLoi()
    {
        var services = new ServiceCollection();
        services.AddScoped(typeof(IGoodService), p => p.GetRequiredService<SubstituteService>());
        services.AddScoped<SubstituteService>();

        var violations = FindRegistrationViolations(services, [typeof(IGoodService)], [typeof(GoodService), typeof(SubstituteService)]);

        Assert.Contains(violations, v => v.Contains("phải trỏ tới GoodService nhưng đang trỏ tới SubstituteService"));
    }

    [Fact]
    public void B5_LifetimeKhongPhaiScoped_BiBaoLoi()
    {
        var services = new ServiceCollection();
        services.AddSingleton<IGoodService, GoodService>();

        var violations = FindRegistrationViolations(services, [typeof(IGoodService)], [typeof(GoodService)]);

        Assert.Contains(violations, v => v.Contains("IGoodService: lifetime Singleton, yêu cầu Scoped"));
    }

    [Fact]
    public void B5_FactoryXinClassChuaTuDangKy_BiBaoLoi()
    {
        var services = new ServiceCollection();
        services.AddScoped(typeof(IGoodService), p => p.GetRequiredService<GoodService>());

        var violations = FindRegistrationViolations(services, [typeof(IGoodService)], [typeof(GoodService)]);

        Assert.Contains(violations, v => v.Contains("factory lấy GoodService nhưng class này chưa tự đăng ký Scoped"));
    }

    [Fact]
    public void B5_FactoryPhucTap_BaoKhongXacDinhDuocKieu()
    {
        // Factory xin interface: provider giả không dựng được nên check phải báo lỗi (fail-closed), không bỏ qua.
        var services = new ServiceCollection();
        services.AddScoped(typeof(IGoodService), p =>
        {
            _ = p.GetRequiredService<IOtherService>();
            return new GoodService();
        });

        var violations = FindRegistrationViolations(services, [typeof(IGoodService)], [typeof(GoodService)]);

        Assert.Contains(violations, v => v.Contains("IGoodService: không xác định được kiểu triển khai"));
    }

    // Vi phạm đăng ký DI: mỗi interface I*Service phải có đúng 1 descriptor Scoped, kiểu triển khai (có thể qua factory)
    // phải implement interface và là class cùng tên nếu class đó tồn tại; mọi class *Service phải được một interface trỏ tới.
    private static List<string> FindRegistrationViolations(
        IServiceCollection services, IEnumerable<Type> interfaces, IEnumerable<Type> classes)
    {
        var violations = new List<string>();
        var classList = classes.ToList();
        var used = new HashSet<Type>();

        foreach (var contract in interfaces.OrderBy(t => t.Name, StringComparer.Ordinal))
        {
            var descriptors = services.Where(d => !d.IsKeyedService && d.ServiceType == contract).ToList();
            if (descriptors.Count != 1)
            {
                violations.Add($"{contract.Name}: phải có đúng 1 descriptor trong AddApplication nhưng có {descriptors.Count}");
                continue;
            }

            var descriptor = descriptors[0];
            if (descriptor.Lifetime != ServiceLifetime.Scoped)
                violations.Add($"{contract.Name}: lifetime {descriptor.Lifetime}, yêu cầu Scoped");

            var implementation = ResolveImplementationType(descriptor);
            if (implementation is null)
            {
                violations.Add($"{contract.Name}: không xác định được kiểu triển khai (cần AddScoped<I, T> hoặc factory GetRequiredService<T>)");
                continue;
            }

            used.Add(implementation);
            if (!contract.IsAssignableFrom(implementation))
            {
                violations.Add($"{contract.Name}: kiểu triển khai {implementation.Name} không implement interface này");
                continue;
            }

            var expectedName = contract.Name[1..];
            var sameName = classList.FirstOrDefault(c => c.Name == expectedName);
            if (sameName is not null && implementation != sameName)
                violations.Add($"{contract.Name}: phải trỏ tới {expectedName} nhưng đang trỏ tới {implementation.Name}");

            if (descriptor.ImplementationType is null)
            {
                var self = services.Where(d => !d.IsKeyedService && d.ServiceType == implementation).ToList();
                if (self.Count != 1 || self.Single().ImplementationType != implementation || self.Single().Lifetime != ServiceLifetime.Scoped)
                    violations.Add($"{contract.Name}: factory lấy {implementation.Name} nhưng class này chưa tự đăng ký Scoped đúng 1 lần");
            }
        }

        foreach (var cls in classList.Where(c => !used.Contains(c)))
            violations.Add($"{cls.Name}: không interface nào đăng ký trỏ tới (quên đăng ký DI?)");

        return violations;
    }

    // Với factory, gọi thử trên provider giả để biết class thật được xin; null nếu không xác định được.
    private static Type? ResolveImplementationType(ServiceDescriptor descriptor)
    {
        if (descriptor.ImplementationType is not null)
            return descriptor.ImplementationType;
        if (descriptor.ImplementationFactory is null)
            return null;

        try
        {
            return descriptor.ImplementationFactory(new UninitializedProvider()).GetType();
        }
        catch (InvalidOperationException)
        {
            // Provider giả không dựng được phụ thuộc mà factory xin; lỗi khác là lỗi lập trình nên để lộ ra.
            return null;
        }
    }

    private static IEnumerable<Type> ServiceInterfaces()
        => ArchitectureHelper.ApplicationAssembly.GetTypes()
            .Where(t => t is { IsInterface: true, IsPublic: true }
                && t.Name.StartsWith('I') && t.Name.EndsWith("Service", StringComparison.Ordinal)
                && t.Namespace is not null && t.Namespace.EndsWith(".Services", StringComparison.Ordinal))
            .OrderBy(t => t.Name, StringComparer.Ordinal);

    private static IEnumerable<Type> ServiceClasses()
        => ArchitectureHelper.ApplicationAssembly.GetTypes()
            .Where(t => t is { IsClass: true, IsAbstract: false, IsNested: false }
                && t.Name.EndsWith("Service", StringComparison.Ordinal)
                && !t.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false))
            .OrderBy(t => t.Name, StringComparer.Ordinal);

    // Provider giả: trả instance chưa khởi tạo của class cụ thể được xin để đọc kiểu mà factory chọn.
    private sealed class UninitializedProvider : IServiceProvider, ISupportRequiredService
    {
        public object? GetService(Type serviceType)
            => serviceType is { IsClass: true, IsAbstract: false }
                ? RuntimeHelpers.GetUninitializedObject(serviceType)
                : null;

        public object GetRequiredService(Type serviceType)
            => GetService(serviceType) ?? throw new InvalidOperationException($"Không tạo được {serviceType.Name}");
    }

    private interface IGoodService;
    private interface IOtherService;
    private interface IViaFactoryService;
    private interface IBadLifetimeService;
    private interface IMissingService;
    private interface IUnregisteredService;
    private sealed class GoodService : IGoodService, IViaFactoryService;
    private sealed class WrongService;
    private sealed class SubstituteService : IGoodService;
    private sealed class BadLifetimeService : IBadLifetimeService;
    private sealed class MissingService : IMissingService;
    private sealed class OrphanService;
}
