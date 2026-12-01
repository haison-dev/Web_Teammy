using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.SignalR;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using Teammy.Api.Common;
using Teammy.Api.Hubs;
using Teammy.Application;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddApiResponses();
builder.Services.AddMemoryCache();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSignalR(o => o.AddFilter<AppExceptionHubFilter>());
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
        .AllowCredentials());
});

// Service của tầng Application
builder.Services.AddApplication();

// Gửi thông báo thời gian thực qua SignalR
builder.Services.AddScoped<IGroupChatNotifier, GroupChatNotifier>();
builder.Services.AddScoped<IInvitationNotifier, InvitationNotifier>();
builder.Services.AddScoped<IAnnouncementNotifier, AnnouncementNotifier>();
builder.Services.AddScoped<IActivityLogNotifier, ActivityLogNotifier>();
builder.Services.AddScoped<IGroupStatusNotifier, GroupStatusNotifier>();
builder.Services.AddSingleton<IChatPresenceTracker, ChatPresenceTracker>();

// Tầng Infrastructure (DbContext, xác thực, repository)
builder.Services.AddInfrastructure(builder.Configuration);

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
            // Trình duyệt không gửi được header khi mở WebSocket nên SignalR truyền token qua query.
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;

                if (!string.IsNullOrEmpty(accessToken) &&
                    (path.StartsWithSegments("/groupChatHub")
                     || path.StartsWithSegments("/notificationHub")))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
        o.Events.UseResponseData();
    });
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
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<GroupChatHub>("/groupChatHub");
app.MapHub<NotificationHub>("/notificationHub");
app.Run();
