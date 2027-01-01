// Count a module once per page, even if multiple import paths reach it.
function reachable(imports, entry, includeDynamic = false) {
    const seen = new Set();
    function visit(file) {
        if (seen.has(file)) return;
        if (!Array.isArray(imports?.[file])) throw new Error(`Missing browser import metadata for ${file}.`);
        seen.add(file);
        for (const dependency of imports[file]) {
            if (includeDynamic || dependency.kind !== 'dynamic-import') visit(dependency.path);
        }
    }
    visit(entry);
    return [...seen].sort();
}

export function browserBudgetGroups({ entry, imports, files }) {
    return {
        initial: reachable(imports, entry.script),
        // The homepage starts the editor import immediately. Count all its reachable
        // chunks here, even those outside the static import graph.
        startup: reachable(imports, entry.script, true),
        conformance: reachable(imports, entry.conformanceScript),
        performance: reachable(imports, entry.performanceScript),
        docs: reachable(imports, entry.docsScript),
        total: files.filter((file) => file.endsWith('.js'))
    };
}
