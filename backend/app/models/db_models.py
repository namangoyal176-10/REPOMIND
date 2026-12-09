"""Normalized SQLAlchemy ORM models for RepoMind (PostgreSQL + pgvector & SQLite compatible)."""

import uuid
from datetime import datetime, timezone
from typing import Any, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class Repository(Base):
    __tablename__ = "repositories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    html_url: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    default_branch: Mapped[str] = mapped_column(String(120), default="main")
    primary_language: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    license_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    stars_count: Mapped[int] = mapped_column(Integer, default=0)
    forks_count: Mapped[int] = mapped_column(Integer, default=0)
    open_issues_count: Mapped[int] = mapped_column(Integer, default=0)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False)
    repo_created_at: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    repo_updated_at: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    analyses: Mapped[List["RepositoryAnalysis"]] = relationship(
        back_populates="repository", cascade="all, delete-orphan"
    )


class RepositoryAnalysis(Base):
    __tablename__ = "repository_analyses"
    __table_args__ = (
        UniqueConstraint("repository_id", "commit_sha", name="uq_repo_commit_analysis"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    commit_sha: Mapped[str] = mapped_column(String(64), nullable=False)
    branch: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="pending", index=True)
    progress_stage: Mapped[str] = mapped_column(String(120), default="queued")
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    total_tree_files: Mapped[int] = mapped_column(Integer, default=0)
    analyzed_files_count: Mapped[int] = mapped_column(Integer, default=0)
    total_analyzed_bytes: Mapped[int] = mapped_column(Integer, default=0)
    is_partial: Mapped[bool] = mapped_column(Boolean, default=False)
    coverage_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    languages_json: Mapped[dict] = mapped_column(JSON, default=dict)
    detected_frameworks_json: Mapped[list] = mapped_column(JSON, default=list)
    detected_dependencies_json: Mapped[list] = mapped_column(JSON, default=list)
    directory_summary_json: Mapped[list] = mapped_column(JSON, default=list)
    file_tree_json: Mapped[list] = mapped_column(JSON, default=list)
    readme_content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ai_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    embeddings_ready: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    repository: Mapped["Repository"] = relationship(back_populates="analyses")
    source_files: Mapped[List["SourceFile"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    code_chunks: Mapped[List["CodeChunk"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    dependency_nodes: Mapped[List["DependencyNode"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    dependency_edges: Mapped[List["DependencyEdge"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    conversations: Mapped[List["Conversation"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    roadmaps: Mapped[List["SavedRoadmap"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )


class SourceFile(Base):
    __tablename__ = "source_files"
    __table_args__ = (
        UniqueConstraint("analysis_id", "path", name="uq_analysis_file_path"),
        Index("ix_source_files_analysis_lang", "analysis_id", "language"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    path: Mapped[str] = mapped_column(String(1024), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    directory: Mapped[str] = mapped_column(String(1024), default="")
    language: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    line_count: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[str] = mapped_column(Text, default="")
    symbols_json: Mapped[list] = mapped_column(JSON, default=list)
    imports_json: Mapped[list] = mapped_column(JSON, default=list)

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="source_files")
    chunks: Mapped[List["CodeChunk"]] = relationship(
        back_populates="source_file", cascade="all, delete-orphan"
    )


class CodeChunk(Base):
    __tablename__ = "code_chunks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_file_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("source_files.id", ondelete="CASCADE"), nullable=False, index=True
    )
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    language: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    start_line: Mapped[int] = mapped_column(Integer, nullable=False)
    end_line: Mapped[int] = mapped_column(Integer, nullable=False)
    symbol_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="code_chunks")
    source_file: Mapped["SourceFile"] = relationship(back_populates="chunks")
    embedding: Mapped[Optional["ChunkEmbedding"]] = relationship(
        back_populates="chunk", cascade="all, delete-orphan", uselist=False
    )


class ChunkEmbedding(Base):
    __tablename__ = "embeddings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    chunk_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("code_chunks.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    dimensions: Mapped[int] = mapped_column(Integer, nullable=False)
    vector_json: Mapped[List[float]] = mapped_column(JSON, nullable=False)

    chunk: Mapped["CodeChunk"] = relationship(back_populates="embedding")


class DependencyNode(Base):
    __tablename__ = "dependency_nodes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    node_key: Mapped[str] = mapped_column(String(1024), nullable=False)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    node_type: Mapped[str] = mapped_column(String(32), default="file")  # file, external, unresolved
    language: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    directory: Mapped[str] = mapped_column(String(512), default="")
    is_entry_point: Mapped[bool] = mapped_column(Boolean, default=False)

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="dependency_nodes")


class DependencyEdge(Base):
    __tablename__ = "dependency_edges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_key: Mapped[str] = mapped_column(String(1024), nullable=False)
    target_key: Mapped[str] = mapped_column(String(1024), nullable=False)
    edge_type: Mapped[str] = mapped_column(String(32), default="internal")  # internal, external, unresolved
    import_name: Mapped[str] = mapped_column(String(512), default="")

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="dependency_edges")


class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), default="Repository Chat")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="conversations")
    messages: Mapped[List["ChatMessage"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan", order_by="ChatMessage.created_at"
    )


class ChatMessage(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    conversation_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user, assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    citations_json: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")


class SavedRoadmap(Base):
    __tablename__ = "saved_roadmaps"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("repository_analyses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    roadmap_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    completed_steps_json: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    analysis: Mapped["RepositoryAnalysis"] = relationship(back_populates="roadmaps")
