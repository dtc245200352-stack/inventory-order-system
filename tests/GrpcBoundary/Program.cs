using Grpc.Core;
using Grpc.Net.Client;
using Stockflow.Contracts;
using var channel = GrpcChannel.ForAddress(args[0]);
var client = new Inventory.InventoryClient(channel);
foreach (var key in new[] { "", "incorrect-service-key" })
{
    var headers = new Metadata(); if (key.Length > 0) headers.Add("x-stockflow-key", key);
    try { await client.PingAsync(new(), headers, DateTime.UtcNow.AddSeconds(3)); throw new Exception("Unauthenticated gRPC call was accepted."); }
    catch (RpcException ex) when (ex.StatusCode == StatusCode.Unauthenticated) { }
}
var valid = new Metadata { { "x-stockflow-key", Environment.GetEnvironmentVariable("InternalServiceKey")! } };
var reply = await client.PingAsync(new(), valid, DateTime.UtcNow.AddSeconds(3));
if (reply.Name != "Inventory.Service") throw new Exception("Unexpected gRPC service.");
Console.WriteLine("PASS: direct gRPC rejects missing/incorrect key and accepts authorized service.");
