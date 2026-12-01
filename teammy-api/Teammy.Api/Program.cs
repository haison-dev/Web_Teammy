using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Http.Features;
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
builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 2L * 1024 * 1024 * 1024; // Giới hạn tệp gửi lên là 2 GB
    options.ValueLengthLimit = int.MaxValue;
    options.MemoryBufferThreshold = int.MaxValue;
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSignalR();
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
        Description = "Put only your JWT token here (Swagger will prefix with 'Bearer ').",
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
builder.Services.AddCors(options =>
{
   options.AddPolicy("TeammyPolicy", policy =>
{
    policy
        .SetIsOriginAllowed(_ => true)  
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
});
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

// JWT
var key = builder.Configuration["Auth:Jwt:Key"]!;
var issuer = builder.Configuration["Auth:Jwt:Issuer"]!;
var audience = builder.Configuration["Auth:Jwt:Audience"]!;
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

// Chỉ ở môi trường phát triển: tạo học kỳ và tài khoản mẫu khi database đã có bảng.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<Teammy.Infrastructure.Persistence.DevelopmentSeeder>().SeedAsync();
}

app.UseApiResponses();
app.UseSwagger(); app.UseSwaggerUI();
app.UseHttpsRedirection();
app.UseCors("TeammyPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<GroupChatHub>("/groupChatHub");
app.MapHub<NotificationHub>("/notificationHub");
app.Run();
