using System.Security.Cryptography;
using System.Text;
using Grpc.Core;
using Grpc.Core.Interceptors;
namespace Stockflow.InventoryService;
public sealed class ServiceKeyInterceptor(IConfiguration config) : Interceptor
{
    public override Task<TResponse> UnaryServerHandler<TRequest,TResponse>(TRequest request, ServerCallContext context,
        UnaryServerMethod<TRequest,TResponse> continuation)
    {
        var supplied = context.RequestHeaders.GetValue("x-stockflow-key") ?? "";
        var expected = config["InternalServiceKey"]!;
        if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(supplied), Encoding.UTF8.GetBytes(expected)))
            throw new RpcException(new Status(StatusCode.Unauthenticated, "Service credentials required."));
        return continuation(request, context);
    }
}
