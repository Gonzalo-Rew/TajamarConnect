using System.Text.Json.Serialization.Metadata;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Serialization;
using TajamarConnect.Api.Services;

var builder = WebApplication.CreateBuilder(args);

var openApiPath = Path.Combine(AppContext.BaseDirectory, "specs", "openapi", "api.yaml");

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddHttpClient<CampusAuthService>();
builder.Services.AddHttpClient("Locations", client =>
{
    client.Timeout = TimeSpan.FromSeconds(8);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("TajamarConnect/1.0 (+https://github.com/Gonzalo-Rew/TajamarConnect)");
}).RemoveAllLoggers();
builder.Services.AddSingleton<LocationSearch>();
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.TypeInfoResolver = new DefaultJsonTypeInfoResolver
        {
            Modifiers = { EnumMemberJsonModifier.Apply }
        };
    });

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendDev", policy =>
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var app = builder.Build();

app.UseCors("FrontendDev");
app.MapControllers();

app.MapGet("/api-docs/openapi.yaml", async () =>
{
    if (!File.Exists(openApiPath))
    {
        return Results.Problem("No se encontró specs/openapi/api.yaml.", statusCode: 500);
    }

    var yaml = await File.ReadAllTextAsync(openApiPath);
    return Results.Text(yaml, "application/yaml");
});

app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/api-docs/openapi.yaml", "TajamarConnect API v0.1.0");
    options.RoutePrefix = "swagger";
});

app.Run();
