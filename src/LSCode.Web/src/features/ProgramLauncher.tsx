import { ArrowUpRight } from "lucide-react";
import { request } from "../bridge";
import type { Project, Settings } from "../bridge";
import { Button } from "../ui";

export function ProgramLauncher({ project, settings: _settings, run, onSettings: _onSettings, onStatus }: {
  project?: Project;
  settings: Settings;
  run: <T>(work: () => Promise<T>) => Promise<T | undefined>;
  onSettings: (settings: Settings) => void;
  onStatus: (message: string) => void;
}) {
  return <Button variant="ghost" className="program-button" disabled={!project}
    title="Mở Web Host 2 trong profile dự án" onClick={() => void run(async () => {
    if (!project) throw new Error("Chọn dự án trước.");
    await request("project.program.openHost", { id: project.id });
    onStatus("Đã mở chương trình.");
  })}>
    <ArrowUpRight size={17} />
    Mở chương trình
  </Button>;
}
