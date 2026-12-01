using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Common;

[ApiController]
public abstract class BaseApiController : ControllerBase
{
    /// <summary>Id người dùng đang đăng nhập. Trả lỗi 401 nếu token không có id.</summary>
    protected Guid CurrentUserId
        => CurrentUserIdOrNull ?? throw new UnauthenticatedException("Phiên đăng nhập không hợp lệ.");

    /// <summary>Id người dùng đang đăng nhập, hoặc null ở API cho phép gọi khi chưa đăng nhập.</summary>
    protected Guid? CurrentUserIdOrNull
    {
        get
        {
            var value = User.FindFirstValue(ClaimTypes.NameIdentifier)
                        ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
            return Guid.TryParse(value, out var id) ? id : null;
        }
    }

    protected ActionResult<ResponseData<T>> Success<T>(T data, object? data2nd = null)
        => Ok(ResponseData.Success(data, data2nd));

    /// <summary>Phản hồi thành công cho thao tác không có dữ liệu trả về.</summary>
    protected ActionResult<ResponseData<object>> Success()
        => Ok(ResponseData.Success<object>(null));

    /// <summary>Nội dung tệp gửi lên; trả lỗi 400 nếu không có tệp.</summary>
    protected static Stream OpenUpload(IFormFile? file)
        => file is { Length: > 0 }
            ? file.OpenReadStream()
            : throw new BadRequestException("Vui lòng chọn tệp.");

    /// <summary>Tệp tải xuống không bọc trong ResponseData.</summary>
    protected FileContentResult Excel(byte[] content, string fileName)
        => File(content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName);
}
