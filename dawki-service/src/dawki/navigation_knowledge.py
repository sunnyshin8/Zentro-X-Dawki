from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from pathlib import Path


KNOWLEDGE_VERSION = "zentro-navigation-2026-07-21"
_KNOWLEDGE_PATH = Path(
    os.getenv(
        "DAWKI_NAVIGATION_KNOWLEDGE_PATH",
        str(Path(__file__).resolve().parents[2] / "knowledge" / "navigation-v1.json"),
    )
)
_TOKEN = re.compile(r"[a-z0-9]+")


@dataclass(frozen=True)
class KnowledgeMatch:
    document_id: str
    document_version: str
    title: str
    section: str
    source_uri: str
    answer: str


def _documents() -> list[dict[str, object]]:
    payload = json.loads(_KNOWLEDGE_PATH.read_text(encoding="utf-8"))
    if payload.get("knowledge_version") != KNOWLEDGE_VERSION:
        raise ValueError("navigation knowledge version mismatch")
    return payload["documents"]


def retrieve_navigation_answer(query: str) -> KnowledgeMatch | None:
    tokens = set(_TOKEN.findall(query.lower()))
    best: tuple[int, dict[str, object]] | None = None
    for document in _documents():
        keywords = {str(keyword).lower() for keyword in document["keywords"]}
        score = len(tokens & keywords)
        if score and (best is None or score > best[0]):
            best = (score, document)
    if best is None:
        return None
    document = best[1]
    return KnowledgeMatch(
        document_id=str(document["document_id"]),
        document_version=str(document["document_version"]),
        title=str(document["title"]),
        section=str(document["section"]),
        source_uri=str(document["source_uri"]),
        answer=str(document["answer"]),
    )
