export function classifyChanges(paths, event) {
  const full = { main: true, support: true };
  if (event !== "pull_request" || !Array.isArray(paths) || !paths.length) return full;
  let main = false, support = false;
  for (const path of paths) {
    if (typeof path !== "string" || !path || path.includes("\u0000")) return full;
    if (path.startsWith("android/")) main = true;
    else if (path.startsWith("school-support-android/")) support = true;
    else if (path === "README.md" || path.startsWith("docs/") ||
      path.startsWith("tests/") ||
      /^src\/components\/.+\.tsx$/.test(path) ||
      /^src\/app\/\[schoolSlug\]\/\(app\)\/.+\/page\.tsx$/.test(path) ||
      /^src\/app\/[^/]+\.css$/.test(path)) continue;
    else return full;
  }
  return { main, support };
}
