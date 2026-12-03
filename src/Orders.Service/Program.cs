using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Grpc.Core;
using Grpc.Net.Client;
using Stockflow.Contracts;
using Stockflow.Orders;
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://localhost:{builder.Configuration.GetValue("Port", 5180)}");
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 32 * 1024);
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow);
builder.Services.AddSingleton(GrpcChannel.ForAddress(builder.Configuration["InventoryUrl"] ?? "http://localhost:5182"));
builder.Services.AddSingleton(sp => new Inventory.InventoryClient(sp.GetRequiredService<GrpcChannel>()));
builder.Services.AddSingleton<OrderStore>(); builder.Services.AddSingleton<OrderProcessor>(); builder.Services.AddHostedService<OrderRecovery>();
var app = builder.Build(); app.Services.GetRequiredService<OrderStore>();
app.UseExceptionHandler();
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers.XContentTypeOptions = "nosniff";
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'self'";
    ctx.Response.Headers.CacheControl = "no-store";
    // The local demo has no account system. Reject cross-origin browser writes.
    if (ctx.Request.Method is "POST" or "PATCH" && ctx.Request.Headers.TryGetValue("Origin", out var origin) && !string.Equals(origin, $"{ctx.Request.Scheme}://{ctx.Request.Host}", StringComparison.OrdinalIgnoreCase))
    {
        ctx.Response.StatusCode = 403; return;
    }
    try { await next(); }
    catch (RpcException ex)
    {
        var status = ex.StatusCode switch { StatusCode.InvalidArgument => 400, StatusCode.NotFound => 404, StatusCode.AlreadyExists or StatusCode.Aborted or StatusCode.FailedPrecondition => 409, _ => 503 };
        await Results.Problem(statusCode: status, title: status == 503 ? "Inventory Service chưa sẵn sàng. Hãy thử lại." : ex.Status.Detail).ExecuteAsync(ctx);
    }
});
app.UseDefaultFiles(); app.UseStaticFiles();
app.MapGet("/health", () => new { service = "Orders.Service", status = "alive", database = "orders.db" });
app.MapGet("/health/ready", async (Inventory.InventoryClient inventory, CancellationToken ct) =>
{
    await inventory.PingAsync(new(), deadline: DateTime.UtcNow.AddSeconds(2), cancellationToken: ct);
    return Results.Ok(new { status = "ready", inventory = "connected via gRPC" });
});
app.MapGet("/products", async (Inventory.InventoryClient inventory, CancellationToken ct) =>
{
    var result = await inventory.ListProductsAsync(new(), deadline: DateTime.UtcNow.AddSeconds(3), cancellationToken: ct);
    return Results.Ok(result.Products.Select(ProductView));
});
app.MapGet("/products/{id:guid}/movements", async (Guid id, int? page, int? pageSize, Inventory.InventoryClient inventory, CancellationToken ct) =>
{
    var result = await inventory.ListStockMovementsAsync(new() { ProductId = id.ToString(), Page = page ?? 1, PageSize = pageSize ?? 10 },
        deadline: DateTime.UtcNow.AddSeconds(3), cancellationToken: ct);
    return Results.Ok(new { Items = result.Items.Select(m => new { m.Id, m.Delta, m.OrderId, m.Reason, m.CreatedAt }), result.Total, result.Page, result.PageSize });
});
app.MapPost("/products", async (ProductInput input, Inventory.InventoryClient inventory, CancellationToken ct) =>
{
    var product = await inventory.CreateProductAsync(new() { Sku = input.Sku ?? "", Name = input.Name ?? "", PriceVnd = input.PriceVnd, InitialStock = input.InitialStock }, deadline: DateTime.UtcNow.AddSeconds(3), cancellationToken: ct);
    return Results.Created("/products", ProductView(product));
});
app.MapPatch("/products/{id:guid}/stock", async (Guid id, AdjustmentInput input, Inventory.InventoryClient inventory, CancellationToken ct) =>
{
    var product = await inventory.AdjustStockAsync(new() { ProductId = id.ToString(), Delta = input.Delta, ExpectedVersion = input.Version, Reason = input.Reason ?? "" }, deadline: DateTime.UtcNow.AddSeconds(3), cancellationToken: ct);
    return Results.Ok(ProductView(product));
});
app.MapPost("/orders", async (CreateOrder input, HttpContext context, OrderStore store, OrderProcessor processor) =>
{
    var customer = input.CustomerName?.Trim(); var key = context.Request.Headers["Idempotency-Key"].ToString();
    if (string.IsNullOrEmpty(customer) || customer.Length is < 2 or > 100 || input.Items is null || input.Items.Count is < 1 or > 50 || input.Items.Any(i => i is null || !Guid.TryParse(i.ProductId, out _) || i.Quantity is < 1 or > 1000))
        return Results.Problem(statusCode: 400, title: "Tên khách cần 2–100 ký tự; đơn cần 1–50 sản phẩm, số lượng mỗi dòng 1–1000.");
    if (key.Length is < 8 or > 100 || !key.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
        return Results.Problem(statusCode: 400, title: "Cần Idempotency-Key từ 8–100 ký tự chữ, số, dấu - hoặc _.");
    var items = input.Items.Select(i => new OrderItem(Guid.Parse(i.ProductId).ToString(), i.Quantity)).OrderBy(i => i.ProductId, StringComparer.Ordinal).ToList();
    if (items.Select(i => i.ProductId).Distinct().Count() != items.Count) return Results.Problem(statusCode: 400, title: "Không được lặp sản phẩm trong một đơn.");
    var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { customer, items }))));
    var result = store.Create(key, hash, customer, items);
    if (result.Conflict) return Results.Problem(statusCode: 409, title: "Idempotency-Key đã được dùng cho nội dung khác.");
    await processor.Process(result.Id, context.RequestAborted);
    var order = store.Get(result.Id)!;
    context.Response.Headers.Location = "/orders/" + order.Id;
    return Results.Json(order, statusCode: order.Status == "Pending" ? 202 : result.Created ? 201 : 200);
});
app.MapGet("/orders/{id:guid}", (Guid id, OrderStore store) => store.Get(id.ToString()) is { } order ? Results.Ok(order) : Results.Problem(statusCode: 404, title: "Không tìm thấy đơn hàng."));
app.MapGet("/orders/search", (string? q, string? status, int? page, int? pageSize, OrderStore store) =>
{
    var query = q?.Trim() ?? ""; var state = status?.Trim() ?? "";
    var number = page ?? 1; var size = pageSize ?? 10;
    if (query.Length > 100 || state is not ("" or "Pending" or "Accepted" or "Rejected") || number is < 1 or > 1000000 || size is < 1 or > 100)
        return Results.Problem(statusCode: 400, title: "Bộ lọc không hợp lệ. Từ khóa tối đa 100 ký tự; trang 1–1000000, kích thước 1–100.");
    return Results.Ok(store.Search(query, state, number, size));
});
app.MapGet("/orders", (OrderStore store) => Results.Ok(store.List()));
app.Run();
static object ProductView(Product p) => new { p.Id, p.Sku, p.Name, p.PriceVnd, p.Stock, p.Version };
public sealed record ProductInput(string? Sku, string? Name, long PriceVnd, int InitialStock);
public sealed record AdjustmentInput(int Delta, long Version, string? Reason);
