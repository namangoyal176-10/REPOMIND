"""Static source-code parser (never executes untrusted code) for symbols, imports, frameworks, and dependency graphs."""

import ast
import json
import posixpath
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Set, Tuple


@dataclass
class ParsedSymbol:
    name: str
    kind: str  # function, class, method, export
    line: int


@dataclass
class ParseResult:
    symbols: List[ParsedSymbol] = field(default_factory=list)
    imports: List[str] = field(default_factory=list)


# Regex patterns for JS/TS (never executing code)
JS_IMPORT_RE = re.compile(
    r"""(?:import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\))"""
)
JS_EXPORT_FUNC_RE = re.compile(
    r"""(?:export\s+(?:async\s+)?)?function\s+([A-Za-z_$][\w$]*)"""
)
JS_EXPORT_CLASS_RE = re.compile(r"""(?:export\s+)?class\s+([A-Za-z_$][\w$]*)""")
JS_CONST_ARROW_RE = re.compile(
    r"""export\s+(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\("""
)

# Go / Rust / Java basic import patterns
GO_IMPORT_RE = re.compile(r"""^\s*(?:[\w.]+\s+)?["']([^"']+)["']""", re.MULTILINE)
RUST_USE_RE = re.compile(r"""^\s*use\s+([A-Za-z0-9_:]+)""", re.MULTILINE)
JAVA_IMPORT_RE = re.compile(r"""^\s*import\s+(?:static\s+)?([A-Za-z0-9_.]+)""", re.MULTILINE)


def parse_python(content: str) -> ParseResult:
    """Safely parse Python source code using stdlib ast.parse (no execution)."""
    result = ParseResult()
    try:
        tree = ast.parse(content)
    except SyntaxError:
        return result

    imports_seen: Set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) or isinstance(node, ast.AsyncFunctionDef):
            result.symbols.append(ParsedSymbol(name=node.name, kind="function", line=node.lineno))
        elif isinstance(node, ast.ClassDef):
            result.symbols.append(ParsedSymbol(name=node.name, kind="class", line=node.lineno))
        elif isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name not in imports_seen:
                    imports_seen.add(alias.name)
                    result.imports.append(alias.name)
        elif isinstance(node, ast.ImportFrom):
            prefix = "." * node.level
            mod = f"{prefix}{node.module or ''}"
            if mod and mod not in imports_seen:
                imports_seen.add(mod)
                result.imports.append(mod)

    result.symbols.sort(key=lambda s: s.line)
    return result


def parse_js_ts(content: str) -> ParseResult:
    """Parse JavaScript/TypeScript imports and top-level symbols via regex."""
    result = ParseResult()
    imports_seen: Set[str] = set()

    for m in JS_IMPORT_RE.finditer(content):
        imp = m.group(1) or m.group(2)
        if imp and imp not in imports_seen:
            imports_seen.add(imp)
            result.imports.append(imp)

    lines = content.splitlines()
    for idx, line in enumerate(lines, start=1):
        for pat, kind in (
            (JS_EXPORT_FUNC_RE, "function"),
            (JS_EXPORT_CLASS_RE, "class"),
            (JS_CONST_ARROW_RE, "export"),
        ):
            m = pat.search(line)
            if m:
                result.symbols.append(ParsedSymbol(name=m.group(1), kind=kind, line=idx))
                break

    return result


def parse_source_file(path: str, language: Optional[str], content: str) -> ParseResult:
    """Dispatch static parsing based on detected language."""
    if not content:
        return ParseResult()
    if language == "Python":
        return parse_python(content)
    if language in {"JavaScript", "TypeScript"}:
        return parse_js_ts(content)
    if language == "Go":
        imports = list(dict.fromkeys(m.group(1) for m in GO_IMPORT_RE.finditer(content)))
        return ParseResult(imports=imports[:40])
    if language == "Rust":
        imports = list(dict.fromkeys(m.group(1) for m in RUST_USE_RE.finditer(content)))
        return ParseResult(imports=imports[:40])
    if language == "Java":
        imports = list(dict.fromkeys(m.group(1) for m in JAVA_IMPORT_RE.finditer(content)))
        return ParseResult(imports=imports[:40])
    return ParseResult()


def extract_manifest_dependencies(files_by_path: Dict[str, str]) -> Tuple[List[str], List[str]]:
    """Extract detected frameworks and external dependencies from manifest files."""
    deps: Set[str] = set()
    frameworks: Set[str] = set()

    # package.json
    for path, content in files_by_path.items():
        if path == "package.json" or path.endswith("/package.json"):
            try:
                pkg = json.loads(content)
                all_deps = {
                    **pkg.get("dependencies", {}),
                    **pkg.get("devDependencies", {}),
                }
                for dep in all_deps:
                    deps.add(dep)
                    lower = dep.lower()
                    if lower == "next":
                        frameworks.add("Next.js")
                    elif lower == "react":
                        frameworks.add("React")
                    elif lower == "vue":
                        frameworks.add("Vue")
                    elif lower == "tailwindcss":
                        frameworks.add("Tailwind CSS")
                    elif lower == "express":
                        frameworks.add("Express")
                    elif lower == "typescript":
                        frameworks.add("TypeScript")
                    elif lower == "vitest":
                        frameworks.add("Vitest")
                    elif lower == "playwright":
                        frameworks.add("Playwright")
            except Exception:
                pass

        # requirements.txt
        elif path == "requirements.txt" or path.endswith("/requirements.txt"):
            for line in content.splitlines():
                line = line.strip()
                if not line or line.startswith("#") or line.startswith("-"):
                    continue
                pkg_name = re.split(r"[=<>!~;\[]", line)[0].strip()
                if pkg_name:
                    deps.add(pkg_name)
                    lower = pkg_name.lower()
                    if lower == "fastapi":
                        frameworks.add("FastAPI")
                    elif lower == "django":
                        frameworks.add("Django")
                    elif lower == "flask":
                        frameworks.add("Flask")
                    elif lower == "sqlalchemy":
                        frameworks.add("SQLAlchemy")
                    elif lower == "pydantic":
                        frameworks.add("Pydantic")
                    elif lower == "pytest":
                        frameworks.add("Pytest")

        # pyproject.toml (simple heuristic)
        elif path == "pyproject.toml" or path.endswith("/pyproject.toml"):
            lower_c = content.lower()
            for fw_key, fw_label in (
                ("fastapi", "FastAPI"),
                ("django", "Django"),
                ("flask", "Flask"),
                ("sqlalchemy", "SQLAlchemy"),
                ("pydantic", "Pydantic"),
                ("pytest", "Pytest"),
            ):
                if fw_key in lower_c:
                    frameworks.add(fw_label)
                    deps.add(fw_key)

    return sorted(frameworks), sorted(deps)[:80]


def _resolve_js_import(source_path: str, imp: str, all_paths: Set[str]) -> Optional[str]:
    """Resolve relative or @/ alias JS/TS imports against analyzed file paths."""
    candidates: List[str] = []
    if imp.startswith("."):
        base_dir = posixpath.dirname(source_path)
        joined = posixpath.normpath(posixpath.join(base_dir, imp))
        candidates.append(joined)
    elif imp.startswith("@/"):
        sub = imp[2:]
        candidates.extend([f"src/{sub}", f"frontend/src/{sub}", sub])
    else:
        return None

    exts = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js"]
    for cand in candidates:
        for ext in exts:
            full = cand + ext
            if full in all_paths:
                return full
    return None


def _resolve_python_import(source_path: str, imp: str, all_paths: Set[str]) -> Optional[str]:
    """Resolve relative or package-style Python imports against analyzed file paths."""
    if imp.startswith("."):
        # Relative import
        dots = len(imp) - len(imp.lstrip("."))
        mod = imp.lstrip(".")
        cur_dir = posixpath.dirname(source_path)
        for _ in range(dots - 1):
            cur_dir = posixpath.dirname(cur_dir)
        rel_path = mod.replace(".", "/") if mod else ""
        base = posixpath.normpath(posixpath.join(cur_dir, rel_path)) if rel_path else cur_dir
        for cand in (f"{base}.py", f"{base}/__init__.py"):
            if cand in all_paths:
                return cand
        return None

    mod_path = imp.replace(".", "/")
    prefixes = ["", "backend/", "src/"]
    for pref in prefixes:
        for cand in (f"{pref}{mod_path}.py", f"{pref}{mod_path}/__init__.py"):
            if cand in all_paths:
                return cand
    return None


def build_dependency_graph(
    parsed_files: List[Dict],
) -> Tuple[List[Dict], List[Dict]]:
    """Build nodes and edges from actually parsed source files and imports.

    Distinguishes internal resolved dependencies, external packages, and unresolved relative imports.
    """
    all_paths = {f["path"] for f in parsed_files}
    nodes_map: Dict[str, Dict] = {}
    edges: List[Dict] = []
    seen_edges: Set[Tuple[str, str, str]] = set()

    entry_filenames = {
        "main.py",
        "app.py",
        "index.ts",
        "index.tsx",
        "index.js",
        "page.tsx",
        "layout.tsx",
        "server.ts",
        "server.js",
        "main.go",
        "main.rs",
    }

    for f in parsed_files:
        path = f["path"]
        name = path.rsplit("/", 1)[-1]
        directory = posixpath.dirname(path) or "."
        nodes_map[path] = {
            "node_key": path,
            "label": name,
            "node_type": "file",
            "language": f.get("language"),
            "directory": directory,
            "is_entry_point": name in entry_filenames,
        }

    for f in parsed_files:
        src = f["path"]
        lang = f.get("language")
        for imp in f.get("imports", []):
            resolved: Optional[str] = None
            if lang in {"JavaScript", "TypeScript"}:
                resolved = _resolve_js_import(src, imp, all_paths)
            elif lang == "Python":
                resolved = _resolve_python_import(src, imp, all_paths)

            if resolved and resolved != src:
                edge_key = (src, resolved, "internal")
                if edge_key not in seen_edges:
                    seen_edges.add(edge_key)
                    edges.append(
                        {
                            "source_key": src,
                            "target_key": resolved,
                            "edge_type": "internal",
                            "import_name": imp,
                        }
                    )
            elif imp.startswith(".") or imp.startswith("@/"):
                target_key = f"unresolved:{imp}"
                if target_key not in nodes_map:
                    nodes_map[target_key] = {
                        "node_key": target_key,
                        "label": imp,
                        "node_type": "unresolved",
                        "language": None,
                        "directory": "unresolved",
                        "is_entry_point": False,
                    }
                edge_key = (src, target_key, "unresolved")
                if edge_key not in seen_edges:
                    seen_edges.add(edge_key)
                    edges.append(
                        {
                            "source_key": src,
                            "target_key": target_key,
                            "edge_type": "unresolved",
                            "import_name": imp,
                        }
                    )
            else:
                pkg_root = imp.split("/")[0] if not imp.startswith("@") else "/".join(imp.split("/")[:2])
                pkg_root = pkg_root.split(".")[0] if lang == "Python" else pkg_root
                if not pkg_root:
                    continue
                target_key = f"ext:{pkg_root}"
                if target_key not in nodes_map:
                    nodes_map[target_key] = {
                        "node_key": target_key,
                        "label": pkg_root,
                        "node_type": "external",
                        "language": None,
                        "directory": "external",
                        "is_entry_point": False,
                    }
                edge_key = (src, target_key, "external")
                if edge_key not in seen_edges:
                    seen_edges.add(edge_key)
                    edges.append(
                        {
                            "source_key": src,
                            "target_key": target_key,
                            "edge_type": "external",
                            "import_name": imp,
                        }
                    )

    return list(nodes_map.values()), edges
