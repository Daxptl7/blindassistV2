"""Lazy-loaded textbook/document RAG upload and Q&A service.

Keeps gateway module imports free of terminal, hardware, or ML dependencies
until document endpoints are actually invoked.
"""
import hashlib
from pathlib import Path
import re

from .database import GatewayDatabase
from .errors import GatewayError

ALLOWED_UPLOAD_SUFFIXES = frozenset({".txt", ".md", ".text"})


def _safe_filename(name: str) -> str:
    base = Path(name or "document.txt").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned[:120] or "document.txt"


def _build_default_rag_pipeline():
    from modules.config_loader import load_settings
    from services.embedder import Embedder
    from services.gemini_agent import GeminiAgent
    from services.rag_pipeline import RAGPipeline
    from services.retriever import Retriever
    from services.vector_store import VectorStore

    settings = load_settings()
    provider = settings.get("embedding_provider", "local")
    embedder = Embedder(
        api_key=settings.get("gemini_api_key"),
        provider=provider,
    )
    store = VectorStore(
        dimension=embedder.dimension,
        embedding_provider=provider,
        embedding_model=getattr(embedder, "model_name", provider),
    )
    retriever = Retriever(embedder=embedder, vector_store=store, cohere_api_key=settings.get("cohere_api_key"))
    agent = GeminiAgent(
        api_key=settings.get("gemini_api_key"),
        model_name=settings.get("gemini_model_name", "gemini-2.5-flash"),
    )
    return RAGPipeline(embedder=embedder, vector_store=store, retriever=retriever, gemini_agent=agent)


class DocumentService:
    """Manages textbook uploads, local persistence, and RAG indexing/queries."""

    def __init__(self, db: GatewayDatabase, uploads_directory: str | Path,
                 *, max_upload_bytes: int = 5 * 1024 * 1024, rag_factory=None):
        self.db = db
        self.uploads_dir = Path(uploads_directory)
        self.max_upload_bytes = max_upload_bytes
        self._rag_factory = rag_factory or _build_default_rag_pipeline
        self._rag = None

    def _pipeline(self):
        if self._rag is None:
            self._rag = self._rag_factory()
        return self._rag

    def upload_and_index(self, filename: str, raw_bytes: bytes, uploaded_by: str,
                         tags: dict | None = None) -> dict:
        if not raw_bytes:
            raise GatewayError("INVALID_REQUEST", 422)
        if len(raw_bytes) > self.max_upload_bytes:
            raise GatewayError("REQUEST_TOO_LARGE", 413)
        safe_name = _safe_filename(filename)
        suffix = Path(safe_name).suffix.lower()
        if suffix not in ALLOWED_UPLOAD_SUFFIXES:
            raise GatewayError("UNSUPPORTED_FILE_TYPE", 415)

        doc_id = hashlib.sha256(raw_bytes).hexdigest()
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        target_path = (self.uploads_dir / f"{doc_id[:16]}_{safe_name}").resolve()
        if self.uploads_dir.resolve() not in target_path.parents:
            raise GatewayError("INVALID_REQUEST", 422)
        target_path.write_bytes(raw_bytes)

        doc_tags = dict(tags or {})
        doc_tags.setdefault("filename", safe_name)
        doc_tags.setdefault("doc_id", doc_id)

        indexed = False
        try:
            indexed = bool(self._pipeline().index_file(str(target_path), tags=doc_tags))
        except Exception:
            indexed = False

        status = "INDEXED" if indexed else "FAILED"
        record = self.db.upsert_document(
            doc_id=doc_id,
            filename=safe_name,
            suffix=suffix,
            size_bytes=len(raw_bytes),
            stored_path=str(target_path),
            tags=doc_tags,
            status=status,
            uploaded_by=uploaded_by,
        )
        return record

    def list_documents(self) -> list[dict]:
        return self.db.list_documents()

    def delete_document(self, doc_id: str) -> bool:
        deleted = self.db.delete_document(doc_id)
        if not deleted:
            return False
        path = Path(deleted["stored_path"])
        try:
            if path.exists() and path.is_file():
                path.unlink()
        except OSError:
            pass
        return True

    def ask(self, query: str, *, top_k: int = 3) -> dict:
        answer = self._pipeline().ask_question(query, top_k=top_k)
        return {"query": query, "answer": answer}
