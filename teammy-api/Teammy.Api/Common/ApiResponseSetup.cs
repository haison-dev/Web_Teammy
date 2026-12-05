using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Common;

/// <summary>
/// Giữ cùng một cấu trúc phản hồi cho các lỗi do framework tạo ra trước khi vào controller:
/// dữ liệu đầu vào sai, chưa đăng nhập hoặc không đủ quyền, và đường dẫn không tồn tại.
/// </summary>
public static class ApiResponseSetup
{
    public static IServiceCollection AddApiResponses(this IServiceCollection services)
    {
        services.AddSingleton<RuntimeApiErrors>();
        services.AddSingleton<IApiErrorCounter>(provider => provider.GetRequiredService<RuntimeApiErrors>());
        services.AddExceptionHandler<GlobalExceptionHandler>();
        services.AddProblemDetails();

        services.Configure<ApiBehaviorOptions>(options =>
        {
            // Câu thông báo mặc định của framework là tiếng Anh nên chỉ lấy tên trường bị lỗi.
            options.InvalidModelStateResponseFactory = context =>
            {
                var fields = context.ModelState
                    .Where(entry => entry.Value!.Errors.Count > 0)
                    .Select(entry => entry.Key.TrimStart('$', '.'))
                    .Where(field => field.Length > 0)
                    .Distinct()
                    .ToList();

                var message = fields.Count == 0
                    ? "Dữ liệu gửi lên không hợp lệ."
                    : $"Dữ liệu không hợp lệ hoặc còn thiếu: {string.Join(", ", fields)}.";

                return new BadRequestObjectResult(ResponseData.Failure(StatusCodes.Status400BadRequest, message));
            };
        });

        return services;
    }

    /// <summary>Thay phản hồi 401 và 403 rỗng của bước xác thực JWT.</summary>
    public static void UseResponseData(this JwtBearerEvents events)
    {
        events.OnChallenge = context =>
        {
            context.HandleResponse();
            context.Response.Headers.WWWAuthenticate = JwtBearerDefaults.AuthenticationScheme;
            return context.Response.WriteFailureAsync(StatusCodes.Status401Unauthorized, "Bạn cần đăng nhập để tiếp tục.");
        };
        events.OnForbidden = context =>
            context.Response.WriteFailureAsync(StatusCodes.Status403Forbidden, "Bạn không có quyền thực hiện thao tác này.");
    }

    /// <summary>Phải đứng đầu pipeline để bao được mọi bước phía sau.</summary>
    public static IApplicationBuilder UseApiResponses(this IApplicationBuilder app)
    {
        app.UseExceptionHandler();
        // Chỉ áp dụng cho mã lỗi chưa có nội dung, ví dụ đường dẫn không tồn tại (404) hoặc 405.
        app.UseStatusCodePages(context =>
        {
            var response = context.HttpContext.Response;
            return response.WriteFailureAsync(response.StatusCode, DescribeStatus(response.StatusCode));
        });
        return app;
    }

    private static string DescribeStatus(int statusCode) => statusCode switch
    {
        StatusCodes.Status404NotFound => "Không tìm thấy đường dẫn được yêu cầu.",
        StatusCodes.Status405MethodNotAllowed => "Phương thức không được hỗ trợ cho đường dẫn này.",
        StatusCodes.Status415UnsupportedMediaType => "Định dạng dữ liệu gửi lên không được hỗ trợ.",
        _ => "Không thể thực hiện yêu cầu."
    };
}
