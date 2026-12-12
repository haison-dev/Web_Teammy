using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Api.Hubs;
using Teammy.Application;
using Teammy.Application.Auth.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddApiResponses();
builder.Services.AddMemoryCache();
var temporaryPasswordOptions = builder.Configuration.GetSection("Auth:TemporaryPassword").Get<TemporaryPasswordOptions>() ?? new();
if (temporaryPasswordOptions.LifetimeDays is < 1 or > 365)
    throw new InvalidOperationException("Thời hạn mật khẩu tạm phải từ 1 đến 365 ngày.");
builder.Services.AddSingleton(Microsoft.Extensions.Options.Options.Create(temporaryPasswordOptions));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSingleton<AccountConnections>();
builder.Services.AddSingleton<IAccountSessionNotifier>(services => services.GetRequiredService<AccountConnections>());
builder.Services.AddSignalR(o =>
{
    o.AddFilter<AppExceptionHubFilter>();
    o.AddFilter<AccountConnections>();
});
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "TEAMMY API", Version = "v1" });

    var jwtSecurityScheme = new OpenApiSecurityScheme
    {
        Scheme = "bearer",
        BearerFormat = "JWT",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Description = "Chỉ dán JWT, Swagger tự thêm tiền tố 'Bearer '.",
        Reference = new OpenApiReference
        {
            Id = "Bearer",
            Type = ReferenceType.SecurityScheme
        }
    };

    c.AddSecurityDefinition("Bearer", jwtSecurityScheme);
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { jwtSecurityScheme, Array.Empty<string>() }
    });
});

// Chỉ các địa chỉ frontend được khai báo mới gọi được API kèm token.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
if (allowedOrigins.Length == 0)
    throw new InvalidOperationException("Chưa cấu hình Cors:AllowedOrigins.");
builder.Services.AddCors(options =>
{
    options.AddPolicy("TeammyPolicy", policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()
        // Cho trình duyệt đọc tên tệp khi tải Excel từ domain khác.
        .WithExposedHeaders("Content-Disposition"));
});

// Service của tầng Application
builder.Services.AddApplication();

// Gửi thông báo thời gian thực qua SignalR
builder.Services.AddScoped<IGroupChatNotifier, GroupChatNotifier>();
builder.Services.AddScoped<IInvitationNotifier, InvitationNotifier>();
builder.Services.AddScoped<IAnnouncementNotifier, AnnouncementNotifier>();
builder.Services.AddScoped<IActivityLogNotifier, ActivityLogNotifier>();
builder.Services.AddScoped<IPermissionsNotifier, PermissionsNotifier>();
builder.Services.AddScoped<IGroupStatusNotifier, GroupStatusNotifier>();
builder.Services.AddScoped<IWorkspaceNotifier, WorkspaceNotifier>();
builder.Services.AddScoped<IForumNotifier, ForumNotifier>();
builder.Services.AddScoped<Teammy.Application.Moderation.IModerationNotifier, ModerationNotifier>();
builder.Services.AddSingleton<IChatPresenceTracker, ChatPresenceTracker>();

// Tầng Infrastructure (DbContext, xác thực, repository)
builder.Services.AddInfrastructure(builder.Configuration);

// Access token nằm trong cookie HttpOnly (xem AuthCookieWriter). Frontend không đọc được token.
builder.Services.Configure<AuthCookieOptions>(builder.Configuration.GetSection(AuthCookieOptions.SectionName));
builder.Services.AddSingleton<AuthCookieWriter>();

// JWT. Khóa không nằm trong source: máy local dùng user-secrets, server dùng biến môi trường Auth__Jwt__Key.
var key = builder.Configuration["Auth:Jwt:Key"];
if (string.IsNullOrWhiteSpace(key) || Encoding.UTF8.GetByteCount(key) < 32)
    throw new InvalidOperationException("Chưa cấu hình Auth:Jwt:Key hoặc khóa ngắn hơn 32 byte.");
var issuer = builder.Configuration["Auth:Jwt:Issuer"];
var audience = builder.Configuration["Auth:Jwt:Audience"];
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new()
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = issuer,
            ValidAudience = audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key))
        };
        o.Events = new JwtBearerEvents
        {
            // Token lấy từ cookie HttpOnly. Header Authorization vẫn dùng được cho Swagger và công cụ test.
            OnTokenValidated = AccountSessionGuard.ValidateAsync,
            OnMessageReceived = context =>
            {
                if (string.IsNullOrEmpty(context.Request.Headers.Authorization))
                {
                    var cookieName = context.HttpContext.RequestServices.GetRequiredService<AuthCookieWriter>().CookieName;
                    if (context.Request.Cookies.TryGetValue(cookieName, out var token))
                        context.Token = token;
                }
                return Task.CompletedTask;
            }
        };
        o.Events.UseResponseData();
    });
builder.Services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
builder.Services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();
builder.Services.AddAuthorization();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    // Tạo học kỳ và tài khoản mẫu khi database đã có bảng.
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<Teammy.Infrastructure.Persistence.DevelopmentSeeder>().SeedAsync();

    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseApiResponses();
// Khi chạy local, frontend gọi qua HTTP. Chuyển hướng sang HTTPS sẽ làm trình duyệt chặn preflight CORS.
if (!app.Environment.IsDevelopment())
    app.UseHttpsRedirection();
app.UseCors("TeammyPolicy");
// Ép sang object: nếu truyền thẳng string[], UseMiddleware coi nó là cả mảng tham số (params object[]).
app.UseMiddleware<CsrfProtectionMiddleware>((object)allowedOrigins);
app.UseAuthentication();
app.Use(AccountSessionGuard.RestrictTemporarySessionAsync);
app.UseAuthorization();
app.MapControllers();
app.MapHub<GroupChatHub>("/groupChatHub");
app.MapHub<NotificationHub>("/notificationHub");
app.Run();
