import type { SkillPackage, Target } from "../../shared/types.ts";
import { packageFiles } from "../../shared/package.ts";
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadMarkdown(text: string) {
  saveBlob(
    new Blob([text], { type: "text/markdown;charset=utf-8" }),
    "SKILL.md",
  );
}
export async function downloadPackage(
  pkg: SkillPackage,
  target: Target,
  onProgress?: (percent: number) => void,
) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [path, content] of Object.entries(packageFiles(pkg, target)))
    zip.file(path, content);
  saveBlob(
    await zip.generateAsync(
      { type: "blob", compression: "DEFLATE" },
      onProgress && (({ percent }) => onProgress(percent)),
    ),
    `${pkg.slug}-${target}.zip`,
  );
}
