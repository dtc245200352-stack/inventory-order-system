using Grpc.Core;
using Grpc.Core.Interceptors;
namespace Stockflow.Orders;
public sealed class ServiceKeyClientInterceptor(string key) : Interceptor
{
    public override AsyncUnaryCall<TResponse> AsyncUnaryCall<TRequest,TResponse>(TRequest request,
        ClientInterceptorContext<TRequest,TResponse> context, AsyncUnaryCallContinuation<TRequest,TResponse> continuation)
    {
        var headers = new Metadata();
        if (context.Options.Headers is {} existing) foreach (var header in existing) headers.Add(header);
        headers.Add("x-stockflow-key", key);
        return continuation(request, new(context.Method, context.Host, context.Options.WithHeaders(headers)));
    }
}
