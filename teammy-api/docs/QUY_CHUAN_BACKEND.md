# Quy chuẩn kiến trúc backend TEAMMY

Tài liệu này áp dụng cho mọi thay đổi trong `teammy-api`. Tính năng mới phải viết theo đúng các quy chuẩn
dưới đây. Khi sửa code cũ chưa đúng quy chuẩn, hãy chỉnh phần đang sửa cho đúng.

## 1. Kiến trúc và chiều phụ thuộc

```
Teammy.Api ──────────► Teammy.Application ──────────► Teammy.Domain
    │                         ▲
    └──► Teammy.Infrastructure ┘
```

| Project                 | Chứa gì                                                              | Được phụ thuộc vào  |
| ----------------------- | -------------------------------------------------------------------- | ------------------- |
| `Teammy.Domain`         | Thực thể và quy tắc cốt lõi                                          | Không project nào   |
| `Teammy.Application`    | Service, DTO, exception nghiệp vụ, interface của hạ tầng             | `Domain`            |
| `Teammy.Infrastructure` | EF Core, migration, repository, xác thực, đọc ghi Excel              | `Application`       |
| `Teammy.Api`            | Controller, SignalR hub, `ResponseData<T>`, cấu hình khởi động       | `Application`; chỉ dùng `Infrastructure` trong `Program.cs` |

Bắt buộc:

- `Application` không tham chiếu EF Core, SQL Server, ASP.NET Core MVC hay `Infrastructure`.
- Controller không dùng `DbContext`, repository hoặc query. Controller chỉ gọi **interface của service**.
- `Application` cần gì từ hạ tầng (database, Excel, tạo token, gửi thông báo) thì khai báo interface ở
  `Application/Common/Interfaces` và triển khai ở `Infrastructure` (hoặc `Api` nếu dùng SignalR).

## 2. Cấu trúc thư mục

Chia theo **module nghiệp vụ**:

```
Teammy.Application/
├─ Common/
│  ├─ Dtos/            # DTO dùng chung nhiều module
│  ├─ Exceptions/      # AppException và các lớp con
│  ├─ Interfaces/      # Interface do tầng ngoài triển khai: repository, query, notifier...
│  └─ Utils/
├─ Majors/
│  ├─ Dtos/            # (nếu module có DTO riêng)
│  └─ Services/
│     ├─ IMajorService.cs
│     └─ MajorService.cs
└─ DependencyInjection.cs
```

- Namespace phải khớp thư mục, viết dạng một dòng: `namespace Teammy.Application.Majors.Services;`.
- Mỗi file chứa một class hoặc interface chính. Riêng các DTO nhỏ cùng chủ đề được gom chung một file.

## 3. Quy tắc đặt tên

| Thành phần                     | Mẫu tên                          | Ví dụ                      |
| ------------------------------ | -------------------------------- | -------------------------- |
| Interface và class service     | `IXxxService` / `XxxService`     | `IMajorService`            |
| Controller                     | `XxxController`                  | `MajorsController`         |
| Truy vấn chỉ đọc               | `IXxxReadOnlyQueries`            | `IMajorReadOnlyQueries`    |
| Ghi dữ liệu                    | `IXxxRepository`, `IXxxWriteRepository` | `IMajorWriteRepository` |
| Dữ liệu trả về                 | `XxxDto`, `XxxViewDto`           | `GroupDetailViewDto`       |
| Dữ liệu nhận vào               | `XxxRequest`                     | `AdminCreateUserRequest`   |
| Method bất đồng bộ             | hậu tố `Async`, nhận `CancellationToken ct` | `GetAsync(id, ct)` |

- Tên class, method, biến viết bằng **tiếng Anh**.
- Class và property trong `Persistence/Models` đặt **PascalCase** như mọi class khác (`GroupMember.GroupId`).
  Bảng và cột trong database vẫn là `snake_case`: tên bảng khai báo bằng `ToTable`, tên cột do
  `AppDbContext.UseSnakeCaseColumnNames` tự đổi (`GroupId` -> `group_id`). Không dùng `HasColumnName` cho từng cột.
- Tên model không được trùng kiểu có sẵn của .NET: bảng `tasks` dùng class `TaskItem` để tránh trùng
  `System.Threading.Tasks.Task`. Không đưa các class model ra khỏi `Infrastructure`.

## 4. Service

- Mỗi service có đủ **2 lớp**: interface `IXxxService` và class `XxxService`, đặt cùng thư mục `Services`.
- Class khai báo `sealed`, nhận phụ thuộc bằng primary constructor và **chỉ nhận interface**.
  Không tạo field chỉ để chép lại tham số constructor.
- Đăng ký trong `Application/DependencyInjection.cs`: `services.AddScoped<IXxxService, XxxService>();`
- Toàn bộ nghiệp vụ nằm ở service: kiểm tra dữ liệu, kiểm tra quyền theo dữ liệu, điều phối repository,
  ghép dữ liệu trả về.
- Kiểm tra quyền theo nhóm (hoặc đối tượng cha) thì mọi ID con trong yêu cầu (công việc, cột, bình luận,
  hạng mục backlog, người được gán...) cũng phải được xác nhận là thuộc đúng nhóm đó. Không tìm thấy trong
  nhóm thì báo `NotFoundException`.
- Thao tác ghi gồm nhiều bước hoặc nhiều repository được bọc trong `IUnitOfWork.ExecuteAsync`. Kiểm tra dữ
  liệu xong mới mở transaction; gửi thông báo realtime sau khi transaction hoàn tất.
- Ngày giờ nhận từ client đi qua `UtcTime.ToUtc`. Giá trị không kèm múi giờ được coi là UTC.
- Service trả về DTO có kiểu rõ ràng. Không trả `object`, kiểu ẩn danh, entity của EF hay `ResponseData<T>`.
- Service không biết gì về HTTP (không dùng `HttpContext`, `IFormFile`, mã trạng thái).
  Với tệp tải lên, service nhận `Stream`.

```csharp
namespace Teammy.Application.Majors.Services;

public interface IMajorService
{
    Task<MajorDto> GetAsync(Guid majorId, CancellationToken ct);
}

public sealed class MajorService(IMajorReadOnlyQueries queries) : IMajorService
{
    public async Task<MajorDto> GetAsync(Guid majorId, CancellationToken ct)
    {
        var major = await queries.GetAsync(majorId, ct)
            ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");

        return new MajorDto(major.MajorId, major.MajorName);
    }
}
```

## 5. Repository và truy vấn

- Repository và query chỉ lo đọc, ghi dữ liệu. **Không đặt quy tắc nghiệp vụ mới trong repository.**
- Truy vấn chỉ đọc dùng `AsNoTracking()`.
- Thao tác ghi nhiều bước phải nằm trong một transaction. Repository tự mở transaction bằng
  `db.BeginOwnedTransactionAsync(ct)` để dùng chung transaction khi service đã mở `IUnitOfWork`.
  Không gọi thẳng `db.Database.BeginTransactionAsync`.
- Không để method trong interface mà không nơi nào gọi.

> **Nợ kỹ thuật hiện có:** các repository Group, Topic, Major, Position, ProjectTracking, Chat,
> GroupFeedback, Invitation, RecruitmentPost, SkillDictionary và User vẫn còn tự kiểm tra nghiệp vụ và ném
> exception. Khi sửa các chức năng đó, hãy chuyển phần kiểm tra lên service. Kanban đã được chuyển xong.

## 6. Controller

- Kế thừa `BaseApiController`, khai báo `sealed`, chỉ nhận **interface của service**.
- Mỗi action chỉ làm 3 việc: nhận dữ liệu, gọi service, trả `Success(...)`.
- **Không dùng `try/catch`.** Lỗi do bộ xử lý chung chuyển thành phản hồi.
- Lấy người dùng hiện tại bằng `CurrentUserId` hoặc `CurrentUserIdOrNull`. Không tự đọc claim để lấy id.
- Nhận tệp bằng `OpenUpload(file)`, trả tệp Excel bằng `Excel(bytes, tênTệp)`.
- Mỗi action phải ghi rõ `[Authorize]`, `[Authorize(Roles = "...")]` hoặc `[AllowAnonymous]`
  (đặt trên action hoặc trên cả controller). Không được tắt quyền bằng cách comment lại.
- `[AllowAnonymous]` chỉ dùng cho đăng nhập và danh mục chung (chuyên ngành, học kỳ, kỹ năng).
  API trả thông tin cá nhân như email phải yêu cầu đăng nhập.
- SignalR hub theo cùng quy tắc: trước khi cho kết nối vào một nhóm SignalR (`Groups.AddToGroupAsync`) hoặc
  phát sự kiện tới nhóm đó, hub phải gọi service để kiểm tra quyền. Lỗi nghiệp vụ được `AppExceptionHubFilter`
  chuyển thành `HubException`, nên hub không cần `try/catch`.

```csharp
[Route("api/majors")]
public sealed class MajorsController(IMajorService service) : BaseApiController
{
    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<MajorDto>>> GetById(Guid id, CancellationToken ct)
        => Success(await service.GetAsync(id, ct));

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<ResponseData<object>>> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return Success();
    }
}
```

## 7. Phản hồi API: `ResponseData<T>`

Mọi API trả JSON đều dùng **đúng một cấu trúc**. Không thêm bớt trường cho riêng một trang hay một API.

```json
{
  "result": 1,
  "data": [],
  "data2nd": null,
  "error": { "code": 200, "message": "" }
}
```

| Trường    | Ý nghĩa                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| `result`  | `1` thành công; `0` yêu cầu bị từ chối hoặc vi phạm nghiệp vụ; `-1` lỗi hệ thống          |
| `data`    | Dữ liệu chính. `null` khi không có gì trả về hoặc khi lỗi. Danh sách rỗng trả `[]`        |
| `data2nd` | Dữ liệu phụ khi một API cần trả hai tập dữ liệu; không dùng thì để `null`                 |
| `error`   | `code` trùng mã HTTP; `message` rỗng khi thành công                                       |

- UI xác định thành công dựa vào `result`, không suy ra từ `data`.
- Thành công luôn trả HTTP `200`, kể cả khi tạo mới. Không dùng `201`, `202`, `204`.
- Lỗi vẫn giữ **mã HTTP thật**.
- Ngoại lệ, không bọc `ResponseData`: tải tệp và SignalR.
- Không dùng object ẩn danh cho `data`. Khai báo record trong `Application`, hoặc trong
  `Api/Common/ApiPayloads.cs` với dữ liệu rất nhỏ như id vừa tạo.

## 8. Xử lý lỗi

Chỉ cần ném exception ở service. `GlobalExceptionHandler` là **nơi duy nhất** tạo phản hồi lỗi.

| Exception                  | HTTP | `result` | Dùng khi                                       |
| -------------------------- | ---- | -------- | ---------------------------------------------- |
| `BadRequestException`      | 400  | 0        | Dữ liệu đầu vào sai                            |
| `UnauthenticatedException` | 401  | 0        | Chưa đăng nhập, sai thông tin đăng nhập        |
| `ForbiddenException`       | 403  | 0        | Đã đăng nhập nhưng không được phép             |
| `NotFoundException`        | 404  | 0        | Không tìm thấy dữ liệu                         |
| `ConflictException`        | 409  | 0        | Mâu thuẫn trạng thái, vi phạm quy tắc nghiệp vụ |
| Exception khác             | 500  | -1       | Lỗi hệ thống; ghi log, không trả nội dung gốc  |

- Không ném `InvalidOperationException`, `ArgumentException`, `KeyNotFoundException` hay
  `UnauthorizedAccessException` để báo lỗi cho người dùng. Các kiểu này được coi là lỗi hệ thống.
- Lỗi cấu hình hoặc lỗi lập trình thì dùng exception chuẩn của .NET.
- `catch` chỉ được dùng khi thật sự xử lý được lỗi. Khi import từng dòng, chỉ bắt `AppException` rồi ghi vào
  danh sách lỗi. Không đưa `ex.Message` của exception khác cho người dùng.
- Trùng khóa: `AppDbContext` đã chuyển thành `DuplicateKeyException`. Repository có thể bắt lại để báo rõ
  giá trị nào bị trùng.

## 9. Tiếng Việt cho thông báo lỗi và comment

**Bắt buộc:** mọi thông báo lỗi và mọi comment trong code viết bằng **tiếng Việt có dấu**.

Phạm vi:

- Thông báo trong exception, kể cả lỗi cấu hình.
- Thông báo trong kết quả import, kiểm tra dữ liệu.
- Nội dung log (`LogError`, `LogWarning`, `LogInformation`).
- Thông báo `THROW` trong trigger SQL và `HubException` của SignalR.
- Comment `//`, `/* */`, `///` và comment trong câu SQL.

Giữ nguyên, không dịch:

- Tên kỹ thuật: tên trường, tham số, class (`StartDate`, `SemesterId`, `TargetRole`).
- Giá trị lưu trong database và mã dùng cho máy (`pending`, `leader`, `group_hiring`).
- Placeholder của log có cấu trúc (`{UserId}`), tên riêng và thuật ngữ (JWT, backlog, mentor).
- File do EF Core tự sinh (`*.Designer.cs`, `AppDbContextModelSnapshot.cs`, migration sinh từ model).

Cách viết thông báo lỗi:

- Là câu hoàn chỉnh, kết thúc bằng dấu chấm, nói rõ điều gì sai hoặc cần làm gì.
- Không chứa chi tiết nội bộ như tên bảng, câu SQL, stack trace.

| Nên viết                                            | Không viết             |
| --------------------------------------------------- | ---------------------- |
| `"Không tìm thấy nhóm."`                            | `"Group not found"`    |
| `"Vui lòng nhập tên nhóm."`                         | `"Loi: thieu name"`    |
| `"StartDate phải trước EndDate."`                   | `"invalid_date"`       |
| `// Nhóm chưa có chuyên ngành thì lấy theo trưởng nhóm.` | `// set major`    |

Comment dùng để giải thích **vì sao** hoặc điều không nhìn thấy ngay từ code. Không viết comment lặp lại
đúng điều code đã nói.

## 10. Database và EF Core

- Database là SQL Server, schema `teammy`. **EF model là nguồn duy nhất** của cấu trúc bảng.
- Đổi model thì tạo migration mới:

  ```powershell
  dotnet ef migrations add <TênMigration> --project Teammy.Infrastructure --startup-project Teammy.Api --output-dir Persistence/Migrations
  ```

- **Không sửa migration đã áp vào bất kỳ database nào.** Cần thay đổi thì tạo migration mới.
- View, trigger và dữ liệu nền viết bằng `migrationBuilder.Sql(...)` trong migration.
- Cột có index, index có điều kiện hoặc ràng buộc `CHECK` phải đặt độ dài (`HasMaxLength`).
- SQL Server không cho nhiều đường cascade cùng tới một bảng. Khóa ngoại mới mặc định nên để
  `NO ACTION` và tự dọn dữ liệu liên quan trong cùng transaction (xem `AppDbContext.SqlServer.cs`).
- Bảng có trigger phải khai báo `HasTrigger`. Trigger nghiệp vụ dùng mã lỗi `51001`–`51999`;
  thông báo của chúng được trả thẳng cho người dùng.
- Mọi mốc thời gian lưu theo **UTC** (`DateTime.UtcNow`).

## 11. Bảo mật và cấu hình

- Không đưa mật khẩu, khóa bí mật, connection string có mật khẩu vào source. Máy local dùng
  `dotnet user-secrets`; server dùng biến môi trường. Ứng dụng dừng khởi động nếu thiếu `Auth:Jwt:Key`
  (tối thiểu 32 byte) hoặc `Cors:AllowedOrigins`.
- Access token nằm trong cookie `HttpOnly` (`Auth:Cookie`), không trả trong body và không nhận qua query string.
  Bản deploy dùng `SameSite=None; Secure` (frontend và API khác site); local dùng `Lax` và tắt `Secure` vì chạy HTTP.
  `CsrfProtectionMiddleware` bắt buộc header `X-Requested-With` cho yêu cầu ghi dùng cookie và kiểm tra `Origin`
  (kể cả khi mở SignalR). Header `Authorization: Bearer` vẫn được chấp nhận cho Swagger và công cụ test.
- CORS chỉ cho phép các địa chỉ khai báo trong `Cors:AllowedOrigins`. Swagger chỉ bật ở môi trường Development.
- Mật khẩu luôn lưu dạng hash qua `IPasswordService`.
- Xóa hoặc đổi tên một khóa cấu hình thì phải tìm **mọi cách đọc** khóa đó (`cfg[...]`,
  `configuration[...]`, `GetValue`, `GetSection`) trước khi xóa.
- API tạo, sửa, xóa hoặc import dữ liệu bắt buộc yêu cầu đăng nhập và đúng vai trò.

## 12. Mã sạch

- Không để lại code, `using`, cấu hình, thành viên private không dùng. Không giữ code đã comment lại.
- Không chép lặp logic. Logic dùng ở từ hai nơi thì tách ra nơi dùng chung (ví dụ `ISpreadsheetService`).
- Không thêm endpoint giữ chỗ chỉ trả "chưa làm".

### Encoding

- Mọi file mã nguồn và tài liệu lưu dạng **UTF-8 có BOM**, xuống dòng **CRLF**.
- Khi sửa file, giữ nguyên BOM và CRLF. Không lưu lại thành UTF-8 không BOM, không đổi sang LF,
  không để một file lẫn cả CRLF và LF.
- Công cụ hoặc script ghi file phải chỉ rõ UTF-8 có BOM và CRLF, không dựa vào mặc định của công cụ.
- Ngoại lệ: `.env`, `.env.*` và `*.sh` lưu UTF-8 **không BOM**, xuống dòng **LF**. BOM làm sai tên biến đầu tiên
  trong `.env` và làm hỏng dòng `#!` của shell script; CRLF làm bash báo lỗi `$'\r'`.
- `.editorconfig` đã khai báo sẵn các quy tắc này.

## 13. Các bước thêm một chức năng mới

1. Cần dữ liệu mới: sửa model trong `Infrastructure/Persistence`, tạo migration.
2. Khai báo interface repository hoặc query ở `Application/Common/Interfaces`, triển khai ở `Infrastructure`,
   đăng ký trong `Infrastructure/DependencyInjection.cs`.
3. Tạo DTO trong `Application/<Module>/Dtos`.
4. Tạo `IXxxService` và `XxxService`, đăng ký trong `Application/DependencyInjection.cs`.
5. Viết controller theo mục 6.
6. Chạy các bước kiểm tra ở mục 14.

## 14. Kiểm tra trước khi commit

Chạy trong thư mục `teammy-api`. Nếu máy chỉ có runtime .NET mới hơn bản 8, đặt `DOTNET_ROLL_FORWARD=Major`.

```powershell
dotnet build Teammy.sln
dotnet format style Teammy.sln --diagnostics IDE0161 IDE0005 IDE0051 IDE0052 --severity info --exclude Teammy.Infrastructure/Persistence/Migrations --verify-no-changes
dotnet ef migrations has-pending-model-changes --project Teammy.Infrastructure --startup-project Teammy.Api
```

Yêu cầu:

- [ ] Build không lỗi và không phát sinh cảnh báo mới.
- [ ] Lệnh kiểm tra style không báo gì.
- [ ] Model không còn thay đổi chưa có migration.
- [ ] Controller chỉ gọi interface service, không `try/catch`, mỗi action ghi rõ quyền.
- [ ] ID con trong yêu cầu (công việc, cột, bình luận...) được kiểm tra thuộc đúng nhóm đã kiểm tra quyền.
- [ ] Ghi nhiều bước nằm trong `IUnitOfWork.ExecuteAsync`; thông báo realtime gửi sau khi ghi xong.
- [ ] Mọi JSON trả về là `ResponseData<T>`.
- [ ] Thông báo lỗi và comment viết bằng tiếng Việt.
- [ ] File đã sửa vẫn là UTF-8 có BOM, xuống dòng CRLF.
