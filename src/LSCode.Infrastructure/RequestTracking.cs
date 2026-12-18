using System.Data;
using LSCode.Shell.Services;
using Microsoft.Data.SqlClient;

namespace LSCode.Infrastructure;

internal static class RequestTracking
{
    public static SqlTarget Resolve()
    {
        var builder = AppConnectionSettings.ReadQlyc();
        builder.ApplicationName = "LS Code";
        return new SqlTarget(builder.DataSource, builder.InitialCatalog, builder.ConnectionString);
    }

    public static async Task<DataTable> ReadAsync(
        SqlTarget target,
        string user,
        DateTime from,
        DateTime to,
        string statuses,
        string project,
        CancellationToken token)
    {
        const string sql = """
            IF OBJECT_ID(N'dbo.nbphyc', N'U') IS NULL
            BEGIN
                RAISERROR(N'Kết nối đã chọn không có bảng QLYC dbo.nbphyc.', 16, 1);
                RETURN;
            END;

            SELECT TOP (1000)
                RTRIM(stt_rec) AS [Số yêu cầu],
                RTRIM(ma_da) AS [Dự án],
                CONVERT(varchar(16), ngay_duyet, 103) + ' ' + LEFT(CONVERT(varchar(8), ngay_duyet, 108), 5) AS [Ngày duyệt],
                RTRIM(ma_lt1) AS [Người xử lý],
                RTRIM(trang_thai) AS [Trạng thái],
                CONVERT(char(10), ngay_dn_ht, 103) AS [Hạn hoàn thành],
                RTRIM(ma_tester1) AS [Tester],
                CONVERT(char(10), ngay_bd_th, 103) AS [LT dự kiến từ],
                CONVERT(char(10), ngay_dk_ht, 103) AS [LT dự kiến đến],
                noi_dung AS [Nội dung]
            FROM dbo.nbphyc
            WHERE ngay_duyet >= @from
              AND ngay_duyet < DATEADD(day, 1, @to)
              AND (@user = N'' OR RTRIM(ma_lt1) = @user)
              AND (@project = N'' OR ma_da = @project)
              AND (@statuses = '' OR CHARINDEX(',' + RTRIM(trang_thai) + ',', ',' + @statuses + ',') > 0)
            ORDER BY ngay_duyet DESC, stt_rec DESC;
            """;
        var codes = statuses.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        if (codes.Any(code => code.Length > 2))
            throw new ArgumentException("Mã trạng thái tối đa 2 ký tự, cách nhau bằng dấu phẩy.");
        return await ProjectDatabase.ReadAsync(target, sql, token,
            new SqlParameter("@project", project.Trim()),
            new SqlParameter("@statuses", string.Join(",", codes).ToUpperInvariant()),
            new SqlParameter("@user", user.Trim()),
            new SqlParameter("@from", from.Date),
            new SqlParameter("@to", to.Date));
    }

    public static async Task<DataTable> ErrorsAsync(SqlTarget target, string user, string tester, string project,
        DateTime from, DateTime to, CancellationToken token)
    {
        using var connection = new SqlConnection(target.ConnectionString);
        await connection.OpenAsync(token);
        using var command = new SqlCommand("dbo.nb_bcctl", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@dfrom", SqlDbType.SmallDateTime).Value = from.Date;
        command.Parameters.Add("@dto", SqlDbType.SmallDateTime).Value = to.Date;
        // The procedure matches three header roles together. Filter individual error roles below.
        command.Parameters.Add("@ma_nhv", SqlDbType.VarChar, 4000).Value = "";
        command.Parameters.Add("@ma_da", SqlDbType.VarChar, 4000).Value = project.Trim();
        command.Parameters.Add("@ma_bo_phan", SqlDbType.VarChar, 4000).Value = "";

        (string Field, string Title)[] columns =
        [
            ("stt_rec", "Số yêu cầu"), ("ma_da", "Dự án"), ("ngay_ok", "Ngày OK"),
            ("ma_lt", "Lập trình"), ("ma_tester", "Tester"), ("ma_loai_loi", "Loại lỗi"),
            ("noi_dung_loi", "Nội dung lỗi"), ("ghi_chu_lt", "Ghi chú lập trình"),
            ("trang_thai", "Trạng thái yêu cầu"), ("ten_menu", "Chức năng"), ("noi_dung", "Nội dung yêu cầu"),
            ("ten_da", "Tên dự án"), ("bp_lt", "Bộ phận"), ("ma_lt1", "Lập trình chính"),
            ("ma_tester1", "Tester chính"), ("ma_nv1", "Nhân viên"), ("ngay_duyet", "Ngày duyệt"),
            ("ngay_giao", "Ngày giao"), ("ngay_ht", "Ngày hoàn thành"), ("ngay_test", "Ngày test"),
            ("stt_rec0", "Dòng"), ("fcode1", "Mã tham chiếu"), ("tlks_yn", "Có TLKS"), ("trang_tlks", "Trang TLKS")
        ];
        var result = new DataTable();
        foreach (var column in columns) result.Columns.Add(column.Title);
        using var reader = await command.ExecuteReaderAsync(token);
        bool Matches(string field, string filter) => string.IsNullOrWhiteSpace(filter)
            || string.Equals(reader[field].ToString()?.Trim(), filter.Trim(), StringComparison.OrdinalIgnoreCase);
        while (await reader.ReadAsync(token))
        {
            if (!Matches("ma_lt", user) || !Matches("ma_tester", tester)) continue;
            result.Rows.Add(columns.Select(column => reader[column.Field] switch
            {
                DateTime date => date.ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture),
                DBNull => "",
                var value => value.ToString()?.TrimEnd()
            }).ToArray());
        }
        return result;
    }

    public static Task<DataTable> StatusesAsync(CancellationToken token) =>
        ProjectDatabase.ReadAsync(Resolve(), """
            SELECT RTRIM(ma_ttyc), RTRIM(ten_ttyc) FROM dbo.nbdmttyc WHERE status = '1' ORDER BY corder
            """, token);

    public sealed record Change(string Code, string? Line, int OldSelected, decimal OldQuantity,
        int Selected, decimal Quantity);

    public sealed record Schedule(DateOnly? Start, DateOnly? End, DateOnly? OriginalStart, DateOnly? OriginalEnd);

    public static async Task SaveAsync(string id, string original, string status, Change[] changes,
        Schedule? schedule, CancellationToken token)
    {
        if (string.IsNullOrWhiteSpace(id) || status.Length > 2 || changes.Length > 999)
            throw new ArgumentException("Yêu cầu hoặc trạng thái không hợp lệ.");
        if (schedule?.Start > schedule?.End)
            throw new ArgumentException("Ngày bắt đầu lập trình phải trước hoặc bằng ngày kết thúc.");
        var username = SettingsStore.Load().StandardCatalogUser?.Trim();
        if (string.IsNullOrEmpty(username))
            throw new InvalidOperationException("Hãy nhập người sử dụng trong Đồng bộ dự án trước khi lưu yêu cầu.");
        var target = Resolve();
        var systemDatabase = target.Database.EndsWith("_A", StringComparison.OrdinalIgnoreCase)
            ? target.Database[..^2] + "_S"
            : target.Database;
        using var builder = new SqlCommandBuilder();
        var users = builder.QuoteIdentifier(systemDatabase) + ".dbo.userinfo";
        using var connection = new SqlConnection(target.ConnectionString);
        await connection.OpenAsync(token);
        using var transaction = connection.BeginTransaction(IsolationLevel.Serializable);
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@original", original);
        command.Parameters.AddWithValue("@status", status);
        command.Parameters.AddWithValue("@username", username);
        command.Parameters.AddWithValue("@editDates", schedule != null);
        void AddDate(string name, DateOnly? date) =>
            command.Parameters.Add(name, SqlDbType.Date).Value = (object?)date?.ToDateTime(TimeOnly.MinValue) ?? DBNull.Value;
        AddDate("@start", schedule?.Start);
        AddDate("@end", schedule?.End);
        AddDate("@originalStart", schedule?.OriginalStart);
        AddDate("@originalEnd", schedule?.OriginalEnd);
        command.CommandText = $"""
            DECLARE @editor int;
            SELECT @editor = MIN(id) FROM {users} WHERE name = @username HAVING COUNT(*) = 1;
            IF @editor IS NULL
                THROW 50007, N'Không xác định được ID duy nhất cho người sử dụng trong Đồng bộ dự án.', 1;
            IF NOT EXISTS (SELECT 1 FROM dbo.nbphyc WITH (UPDLOCK)
                WHERE stt_rec=@id AND ISNULL(trang_thai,'')=@original)
                THROW 50001, N'Yêu cầu đã thay đổi. Hãy tải lại.', 1;
            IF @status <> @original AND NOT EXISTS (SELECT 1 FROM dbo.nbdmttyc WHERE ma_ttyc=@status AND status='1')
                THROW 50002, N'Trạng thái không hợp lệ.', 1;
            IF @editDates=1 AND EXISTS (
                SELECT CAST(ngay_bd_th AS date), CAST(ngay_dk_ht AS date) FROM dbo.nbphyc WHERE stt_rec=@id
                EXCEPT SELECT @originalStart, @originalEnd)
                THROW 50008, N'Ngày lập trình đã thay đổi. Hãy tải lại.', 1;
            UPDATE dbo.nbphyc SET user_id2=@editor,
                trang_thai=CASE WHEN @status<>@original THEN @status ELSE trang_thai END,
                ngay_bd_th=CASE WHEN @editDates=1 AND EXISTS(SELECT @start EXCEPT SELECT @originalStart)
                    THEN @start ELSE ngay_bd_th END,
                ngay_dk_ht=CASE WHEN @editDates=1 AND EXISTS(SELECT @end EXCEPT SELECT @originalEnd)
                    THEN @end ELSE ngay_dk_ht END
            WHERE stt_rec=@id;
            """;
        await command.ExecuteNonQueryAsync(token);
        command.CommandText = """
            DECLARE @line varchar(3), @next int;
            SELECT TOP (1) @line=stt_rec0 FROM dbo.nbctdaumuc WITH (UPDLOCK)
                WHERE stt_rec=@id AND ma_daumuc=@code ORDER BY stt DESC, stt_rec0 DESC;
            IF ISNULL(@line,'') <> @expected
                THROW 50003, N'Đầu mục đã thay đổi. Hãy tải lại.', 1;
            IF @line IS NULL
            BEGIN
                SELECT @next=ISNULL(MAX(CONVERT(int,stt_rec0)),0)+1 FROM dbo.nbctdaumuc WHERE stt_rec=@id;
                IF @next>999 THROW 50004, N'Đã đạt giới hạn dòng.', 1;
                INSERT dbo.nbctdaumuc(stt_rec,stt_rec0,ma_daumuc,ten_daumuc,chon,so_luong,ma_lt,ma_tester,stt)
                SELECT p.stt_rec,RIGHT('000'+CONVERT(varchar(4),@next),3),c.ma_daumuc,c.ten_daumuc,
                       @chosen,@qty,p.ma_lt1,p.ma_tester1,@next
                FROM dbo.nbphyc p CROSS JOIN dbo.nbdsdaumuclt c WHERE p.stt_rec=@id AND c.ma_daumuc=@code;
                IF @@ROWCOUNT<>1 THROW 50005, N'Không xác định được đầu mục.', 1;
            END
            ELSE
            BEGIN
                UPDATE d SET chon=@chosen, so_luong=@qty,
                    ma_lt=CASE WHEN @chosen=1 AND @oldChosen=0 THEN p.ma_lt1 ELSE d.ma_lt END,
                    ma_tester=CASE WHEN @chosen=1 AND @oldChosen=0 THEN p.ma_tester1 ELSE d.ma_tester END
                FROM dbo.nbctdaumuc d JOIN dbo.nbphyc p ON p.stt_rec=d.stt_rec
                WHERE d.stt_rec=@id AND d.stt_rec0=@line AND d.ma_daumuc=@code
                    AND ISNULL(d.chon,0)=@oldChosen AND ISNULL(d.so_luong,0)=@oldQty;
                IF @@ROWCOUNT<>1 THROW 50006, N'Số lượng hoặc lựa chọn đã thay đổi. Hãy tải lại.', 1;
            END
            """;
        foreach (var change in changes)
        {
            if (change.Selected is not (0 or 1) || change.Quantity < 0 ||
                decimal.Truncate(change.Quantity) != change.Quantity || (change.Selected == 0 && change.Quantity != 0))
                throw new ArgumentException("Số lượng phải là số nguyên không âm.");
            command.Parameters.Clear();
            command.Parameters.AddWithValue("@id", id);
            command.Parameters.AddWithValue("@code", change.Code);
            command.Parameters.AddWithValue("@expected", change.Line ?? "");
            command.Parameters.AddWithValue("@chosen", change.Selected);
            command.Parameters.AddWithValue("@qty", change.Quantity);
            command.Parameters.AddWithValue("@oldChosen", change.OldSelected);
            command.Parameters.AddWithValue("@oldQty", change.OldQuantity);
            await command.ExecuteNonQueryAsync(token);
        }
        transaction.Commit();
    }

    public static Task<DataTable> ReadCategoriesAsync(SqlTarget target, string requestId, CancellationToken token)
    {
        if (string.IsNullOrWhiteSpace(requestId)) throw new ArgumentException("Cần số yêu cầu để xem đầu mục.");

        const string sql = """
            IF OBJECT_ID(N'dbo.nbdsdaumuclt', N'U') IS NULL OR OBJECT_ID(N'dbo.nbctdaumuc', N'U') IS NULL
            BEGIN
                RAISERROR(N'Kết nối QLYC chưa có dữ liệu danh mục hoặc chi tiết đầu mục.', 16, 1);
                RETURN;
            END;

            SELECT RTRIM(c.ma_daumuc) AS [Mã đầu mục], RTRIM(c.ten_daumuc) AS [Đầu mục],
                CASE WHEN LTRIM(RTRIM(CONVERT(varchar(20), d.chon))) = '1' THEN 1 ELSE 0 END AS [Chọn],
                COALESCE(d.so_luong, 0) AS [Số lượng],
                RTRIM(d.ma_lt) AS [Lập trình], RTRIM(d.ma_tester) AS [Tester], d.stt_rec0 AS [Dòng]
            FROM dbo.nbdsdaumuclt c
            OUTER APPLY (
                SELECT TOP (1) stt_rec0, chon, so_luong, ma_lt, ma_tester
                FROM dbo.nbctdaumuc
                WHERE stt_rec = @requestId AND ma_daumuc = c.ma_daumuc
                ORDER BY stt DESC, stt_rec0 DESC
            ) d
            ORDER BY c.ma_daumuc;
            """;
        return ProjectDatabase.ReadAsync(target, sql, token, new SqlParameter("@requestId", requestId.Trim()));
    }

    public static async Task<DataTable> StatisticsAsync(
        SqlTarget target,
        int year,
        CancellationToken token)
    {
        const string sql = """
            IF OBJECT_ID(N'dbo.nbphyc', N'U') IS NULL
            BEGIN
                RAISERROR(N'Kết nối đã chọn không có bảng QLYC dbo.nbphyc.', 16, 1);
                RETURN;
            END;

            ;WITH request_data AS (
                SELECT RTRIM(ma_lt1) AS employee, MONTH(ngay_ht) AS month_no, COUNT_BIG(1) AS request_count
                FROM dbo.nbphyc
                WHERE YEAR(ngay_ht) = @year
                  AND trang_thai IN ('HT', 'DT', 'UP', 'OK')
                  AND NULLIF(RTRIM(ma_lt1), '') IS NOT NULL
                GROUP BY RTRIM(ma_lt1), MONTH(ngay_ht)
            ), quantity_data AS (
                SELECT RTRIM(z.ma_lt) AS employee, MONTH(a.ngay_ht) AS month_no, SUM(CONVERT(decimal(28, 4), z.so_luong)) AS quantity
                FROM dbo.nbphyc a
                JOIN dbo.nbctdaumuc z ON a.stt_rec = z.stt_rec
                WHERE YEAR(a.ngay_ht) = @year
                  AND a.trang_thai IN ('HT', 'DT', 'UP', 'OK')
                  AND NULLIF(RTRIM(z.ma_lt), '') IS NOT NULL
                GROUP BY RTRIM(z.ma_lt), MONTH(a.ngay_ht)
            ), monthly AS (
                SELECT employee, month_no, request_count, CONVERT(decimal(28, 4), 0) AS quantity FROM request_data
                UNION ALL
                SELECT employee, month_no, 0, quantity FROM quantity_data
            ), combined AS (
                SELECT employee, month_no, SUM(request_count) AS request_count, SUM(quantity) AS quantity
                FROM monthly GROUP BY employee, month_no
            ), employees AS (
                SELECT employee FROM request_data
                UNION
                SELECT employee FROM quantity_data
            )
            SELECT
                N'' AS [Phòng ban], e.employee AS [Nhân viên],
                SUM(CASE WHEN c.month_no = 1 THEN c.request_count ELSE 0 END) AS [T1],
                SUM(CASE WHEN c.month_no = 2 THEN c.request_count ELSE 0 END) AS [T2],
                SUM(CASE WHEN c.month_no = 3 THEN c.request_count ELSE 0 END) AS [T3],
                SUM(CASE WHEN c.month_no = 4 THEN c.request_count ELSE 0 END) AS [T4],
                SUM(CASE WHEN c.month_no = 5 THEN c.request_count ELSE 0 END) AS [T5],
                SUM(CASE WHEN c.month_no = 6 THEN c.request_count ELSE 0 END) AS [T6],
                SUM(CASE WHEN c.month_no = 7 THEN c.request_count ELSE 0 END) AS [T7],
                SUM(CASE WHEN c.month_no = 8 THEN c.request_count ELSE 0 END) AS [T8],
                SUM(CASE WHEN c.month_no = 9 THEN c.request_count ELSE 0 END) AS [T9],
                SUM(CASE WHEN c.month_no = 10 THEN c.request_count ELSE 0 END) AS [T10],
                SUM(CASE WHEN c.month_no = 11 THEN c.request_count ELSE 0 END) AS [T11],
                SUM(CASE WHEN c.month_no = 12 THEN c.request_count ELSE 0 END) AS [T12],
                COALESCE(SUM(c.request_count), 0) AS [Tổng YC],
                CAST(COALESCE(AVG(CONVERT(decimal(18, 2), c.request_count)), 0) AS decimal(18, 2)) AS [TB YC],
                SUM(CASE WHEN c.month_no = 1 THEN c.quantity ELSE 0 END) AS [SL T1],
                SUM(CASE WHEN c.month_no = 2 THEN c.quantity ELSE 0 END) AS [SL T2],
                SUM(CASE WHEN c.month_no = 3 THEN c.quantity ELSE 0 END) AS [SL T3],
                SUM(CASE WHEN c.month_no = 4 THEN c.quantity ELSE 0 END) AS [SL T4],
                SUM(CASE WHEN c.month_no = 5 THEN c.quantity ELSE 0 END) AS [SL T5],
                SUM(CASE WHEN c.month_no = 6 THEN c.quantity ELSE 0 END) AS [SL T6],
                SUM(CASE WHEN c.month_no = 7 THEN c.quantity ELSE 0 END) AS [SL T7],
                SUM(CASE WHEN c.month_no = 8 THEN c.quantity ELSE 0 END) AS [SL T8],
                SUM(CASE WHEN c.month_no = 9 THEN c.quantity ELSE 0 END) AS [SL T9],
                SUM(CASE WHEN c.month_no = 10 THEN c.quantity ELSE 0 END) AS [SL T10],
                SUM(CASE WHEN c.month_no = 11 THEN c.quantity ELSE 0 END) AS [SL T11],
                SUM(CASE WHEN c.month_no = 12 THEN c.quantity ELSE 0 END) AS [SL T12],
                COALESCE(SUM(c.quantity), 0) AS [Tổng SL],
                CAST(COALESCE(AVG(c.quantity), 0) AS decimal(18, 2)) AS [TB SL]
            FROM employees e
            LEFT JOIN combined c ON c.employee = e.employee
            GROUP BY e.employee
            ORDER BY e.employee;
            """;
        return await ProjectDatabase.ReadAsync(target, sql, token, new SqlParameter("@year", year));
    }

}
