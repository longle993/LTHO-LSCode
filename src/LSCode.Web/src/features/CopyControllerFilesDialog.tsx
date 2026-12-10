import { useEffect, useMemo, useState } from "react";
import { request, type Project } from "../bridge";
import { Button, Modal } from "../ui";

type CopyRow = {
  path: string;
  relativePath: string;
  targetPath: string;
  status: "ready" | "conflict" | "copied" | "skipped" | "error";
  overwriteToken?: string;
  error?: string;
};
const statusLabels = {
  ready: "Sẵn sàng",
  conflict: "File đích đã tồn tại",
  copied: "Đã sao chép",
  skipped: "Đã bỏ qua",
  error: "Lỗi",
};

export function CopyControllerFilesDialog({ root, files, projects, onClose }: {
  root: string;
  files: string[];
  projects: Project[];
  onClose: () => void;
}) {
  const [projectId, setProjectId] = useState("");
  const [mobile, setMobile] = useState(false);
  const [manualPath, setManualPath] = useState<string>();
  const [names, setNames] = useState<Record<string, string>>({});
  const [overwrite, setOverwrite] = useState<Record<string, string>>({});
  const [browseBusy, setBrowseBusy] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const project = projects.find(item => item.id === projectId);
  const preset = mobile ? project?.mobilePath : project?.programPath || project?.sourcePath;
  const destination = manualPath ?? preset ?? "";
  const payload = useMemo(() => ({
    root, destination: destination.trim(),
    files: files.map(path => ({ path, fileName: names[path] })),
  }), [root, destination, files, names]);
  const [preview, setPreview] = useState<{
    payload: typeof payload; revision: number; rows?: CopyRow[]; error?: string;
  }>();
  const [results, setResults] = useState<CopyRow[]>();
  const current = preview?.payload === payload && preview.revision === revision ? preview : undefined;
  const previewBusy = !!payload.destination && !current;
  const busy = browseBusy || copyBusy;

  useEffect(() => {
    if (!payload.destination) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void request<CopyRow[]>("controller.copy.preview", payload).then(rows => {
        if (active) setPreview({ payload, revision, rows });
      }).catch((reason: Error) => {
        if (active) setPreview({ payload, revision, error: reason.message });
      });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [payload, revision]);

  async function browse() {
    setBrowseBusy(true);
    setError("");
    try {
      const path = await request<string | null>("workspace.folder");
      if (path) {
        setManualPath(path);
        setOverwrite({});
      }
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBrowseBusy(false);
    }
  }

  async function copy() {
    if (busy || !current?.rows) return;
    setCopyBusy(true);
    setError("");
    try {
      setResults(await request<CopyRow[]>("controller.copy.execute", {
        ...payload,
        files: payload.files.map((file, index) => {
          const row = current.rows![index];
          const token = row?.status === "conflict" && row.overwriteToken;
          return { ...file, overwriteToken: token && overwrite[file.path] === token ? token : undefined };
        }),
      }));
    } catch (reason) {
      setError((reason as Error).message);
      setOverwrite({});
      setRevision(value => value + 1);
    } finally {
      setCopyBusy(false);
    }
  }

  return <Modal title="Sao chép file" wide className="controller-copy-modal" initialFocus="#controller-copy-project"
    onClose={() => { if (!busy) onClose(); }}>
    <div className="tool-body">
      <div className="controller-copy-project">
        <label>Dự án đích
          <select id="controller-copy-project" aria-label="Dự án đích" value={projectId} disabled={busy || !!results}
            onChange={event => {
              setProjectId(event.target.value);
              setManualPath(undefined);
              setOverwrite({});
            }}>
            <option value="">Chọn mã dự án</option>
            {projects.map(item => <option key={item.id} value={item.id}>
              {item.code ? `${item.code} · ${item.name}` : item.name}
            </option>)}
          </select>
        </label>
        <label className="controller-copy-check">
          <input type="checkbox" checked={mobile} disabled={busy || !!results} onChange={event => {
            setMobile(event.target.checked);
            setManualPath(undefined);
            setOverwrite({});
          }} />
          Đường dẫn Mobile
        </label>
      </div>
      <div className="controller-copy-location">
        <label>Thư mục đích
          <input value={destination} disabled={busy || !!results} onChange={event => {
            setManualPath(event.target.value);
            setOverwrite({});
          }} />
        </label>
        <Button disabled={busy || !!results} onClick={() => void browse()}>Duyệt…</Button>
      </div>
      {mobile && project && !preset && !destination &&
        <p className="controller-copy-status" role="status">Hồ sơ chưa có đường dẫn Mobile. Nhập đường dẫn hoặc dùng Duyệt…</p>}
      {previewBusy && <p className="controller-copy-status" role="status">Đang kiểm tra file đích…</p>}
      {(error || current?.error) && <p className="form-error" role="alert">{error || current?.error}</p>}
      <div className="controller-copy-scroll" role="region" aria-label="Xem trước file sao chép" tabIndex={0}>
        <table className="controller-copy-table">
          <thead><tr>
            <th scope="col">Thư mục tương đối</th><th scope="col">Tên nguồn</th><th scope="col">Phần mở rộng</th>
            <th scope="col">Tên đích</th><th scope="col">Đường dẫn đích</th><th scope="col">Trạng thái</th>
          </tr></thead>
          <tbody>{files.map((path, index) => {
            const name = path.split(/[\\/]/).at(-1) ?? path;
            const extensionIndex = name.lastIndexOf(".");
            const extension = extensionIndex > 0 ? name.slice(extensionIndex) : "—";
            const relativePath = path.slice(root.replace(/[\\/]+$/, "").length).replace(/^[\\/]+/, "");
            const folder = relativePath.split(/[\\/]/).slice(0, -1).join("\\") || ".";
            const row = results?.[index] ?? current?.rows?.[index];
            return <tr key={path}>
              <td>{folder}</td><th scope="row">{name}</th><td>{extension}</td>
              <td><input aria-label={`Tên đích cho ${name}`} value={names[path] ?? name} disabled={busy || !!results}
                aria-invalid={row?.status === "error" || undefined} onChange={event => {
                  setNames(value => ({ ...value, [path]: event.target.value }));
                  setOverwrite({});
                }} /></td>
              <td>{row?.targetPath || "—"}</td>
              <td data-copy-status={row?.status}>
                {row && <div>{statusLabels[row.status]}</div>}
                {row?.error && <div>{row.error}</div>}
                {row?.status === "conflict" && row.overwriteToken &&
                  <label className="controller-copy-check">
                    <input type="checkbox" aria-label={`Ghi đè ${name}`} disabled={busy}
                      checked={overwrite[path] === row.overwriteToken} onChange={event => {
                        const token = event.target.checked ? row.overwriteToken! : "";
                        setOverwrite(value => ({ ...value, [path]: token }));
                      }} />
                    Ghi đè
                  </label>}
              </td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {results && <p className="controller-copy-status" role="status">
        {results.filter(row => row.status === "copied").length} đã sao chép ·{" "}
        {results.filter(row => row.status === "skipped").length} đã bỏ qua ·{" "}
        {results.filter(row => row.status === "error").length} lỗi
      </p>}
    </div>
    <div className="modal-footer">
      <Button disabled={busy} onClick={onClose}>{results ? "Xong" : "Hủy"}</Button>
      {!results && current?.error && <Button onClick={() => setRevision(value => value + 1)}>Kiểm tra lại</Button>}
      {!results && <Button variant="primary" disabled={busy || !current?.rows?.some(row => row.status !== "error")}
        onClick={() => void copy()}>{copyBusy ? "Đang sao chép…" : "Sao chép"}</Button>}
    </div>
  </Modal>;
}
