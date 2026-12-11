using CrudOperation.Extensions;
using DotNetEnv;
using Microsoft.AspNetCore.DataProtection;

if (Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") != "Testing")
{
    Env.Load(Path.Combine(Directory.GetCurrentDirectory(), ".env"));
}

var builder = WebApplication.CreateBuilder(args);

if (builder.Environment.IsEnvironment("Testing"))
{
    // Testing must not read the developer's DPAPI-protected key ring or write to
    // the Windows Event Log. Both are machine/user scoped and can make an
    // otherwise isolated local API fail before serving its first request.
    builder.Logging.ClearProviders();
    builder.Logging.AddConsole();
    var testingKeyDirectory = Path.Combine(Path.GetTempPath(), "CrudOperation-Testing-DataProtection");
    Directory.CreateDirectory(testingKeyDirectory);
    builder.Services.AddDataProtection()
        .PersistKeysToFileSystem(new DirectoryInfo(testingKeyDirectory))
        .SetApplicationName("CrudOperation-Testing");
}

if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("DefaultConnection")))
{
    throw new InvalidOperationException("Database connection string is missing.");
}

builder.Services
    .AddApplicationServices(builder.Configuration)
    .AddApiRateLimiting()
    .AddJwtAuthentication(builder.Configuration)
    .AddFrontendCors(builder.Configuration)
    .AddSwaggerDocumentation();

var app = builder.Build();
app.UseApiPipeline();
app.Run();

public partial class Program { }
