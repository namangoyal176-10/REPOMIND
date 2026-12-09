"""Source-code chunking preserving file paths, line ranges, and symbol names."""

from dataclasses import dataclass
from typing import Dict, List, Optional


@dataclass
class CodeChunkData:
    file_path: str
    language: Optional[str]
    start_line: int
    end_line: int
    symbol_name: Optional[str]
    content: str


def chunk_source_file(
    file_path: str,
    language: Optional[str],
    content: str,
    symbols: List[Dict],
    max_lines_per_chunk: int = 80,
    overlap_lines: int = 12,
) -> List[CodeChunkData]:
    """Split source code into overlapping line-bounded chunks with metadata."""
    if not content or not content.strip():
        return []

    lines = content.splitlines()
    total_lines = len(lines)
    if total_lines <= max_lines_per_chunk:
        first_sym = symbols[0]["name"] if symbols else None
        return [
            CodeChunkData(
                file_path=file_path,
                language=language,
                start_line=1,
                end_line=total_lines,
                symbol_name=first_sym,
                content=content,
            )
        ]

    chunks: List[CodeChunkData] = []
    start = 0
    step = max(1, max_lines_per_chunk - overlap_lines)

    while start < total_lines:
        end = min(total_lines, start + max_lines_per_chunk)
        chunk_lines = lines[start:end]
        chunk_text = "\n".join(chunk_lines)
        start_line_1 = start + 1
        end_line_1 = end

        # Find first symbol inside this line range
        sym_name: Optional[str] = None
        for s in symbols:
            if start_line_1 <= s.get("line", 0) <= end_line_1:
                sym_name = s.get("name")
                break

        chunks.append(
            CodeChunkData(
                file_path=file_path,
                language=language,
                start_line=start_line_1,
                end_line=end_line_1,
                symbol_name=sym_name,
                content=chunk_text,
            )
        )

        if end >= total_lines:
            break
        start += step

    return chunks
