using System.Text.Json.Serialization;

namespace IsusApi.Services;

/// <summary>The ONE error body returned by every failing endpoint. Never contains stack traces or internals.</summary>
public sealed class ApiError
{
    public int Status { get; set; }
    public string Code { get; set; } = "";
    public string Message { get; set; } = "";
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public Dictionary<string, string[]>? Errors { get; set; }
    public string? TraceId { get; set; }
}

/// <summary>Throw from controllers/services to produce a clean error response.</summary>
public sealed class ApiException(int status, string code, string message, Dictionary<string, string[]>? errors = null) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public Dictionary<string, string[]>? Errors { get; } = errors;

    public static ApiException BadRequest(string code, string msg) => new(400, code, msg);
    public static ApiException Unauthorized(string code, string msg) => new(401, code, msg);
    public static ApiException NotFound(string msg = "The requested item was not found.") => new(404, "not_found", msg);
    public static ApiException Conflict(string code, string msg) => new(409, code, msg);
    public static ApiException Validation(string field, string msg) =>
        new(400, "validation_error", "One or more fields are invalid.", new() { [field] = new[] { msg } });
}

public static class ApiErrors
{
    public static Task WriteAsync(HttpContext ctx, int status, string code, string message, Dictionary<string, string[]>? errors = null)
    {
        ctx.Response.StatusCode = status;
        return ctx.Response.WriteAsJsonAsync(new ApiError { Status = status, Code = code, Message = message, Errors = errors, TraceId = ctx.TraceIdentifier });
    }

    public static (string Code, string Message) For(int status) => status switch
    {
        400 => ("bad_request", "The request could not be processed."),
        401 => ("unauthorized", "Authentication is required."),
        403 => ("forbidden", "You do not have permission to perform this action."),
        404 => ("not_found", "The requested item was not found."),
        405 => ("method_not_allowed", "This method is not allowed here."),
        413 => ("payload_too_large", "The request is too large."),
        415 => ("unsupported_media_type", "The content type is not supported."),
        429 => ("too_many_requests", "Too many requests. Please try again later."),
        _ => ("error", "The request failed.")
    };
}
