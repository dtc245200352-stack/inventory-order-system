using Microsoft.AspNetCore.Server.Kestrel.Core;
using Stockflow.InventoryService;
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options =>
{
    options.ListenLocalhost(builder.Configuration.GetValue("GrpcPort", 5182), listener => listener.Protocols = HttpProtocols.Http2);
    options.ListenLocalhost(builder.Configuration.GetValue("HealthPort", 5181), listener => listener.Protocols = HttpProtocols.Http1);
});
builder.Services.AddGrpc(); builder.Services.AddSingleton<InventoryStore>();
var app = builder.Build(); app.Services.GetRequiredService<InventoryStore>();
app.MapGrpcService<InventoryGrpc>();
app.MapGet("/health", () => new { service = "Inventory.Service", status = "alive", database = "inventory.db", transport = "gRPC HTTP/2" });
app.Run();
