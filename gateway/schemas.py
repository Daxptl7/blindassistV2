"""Strict, content-free public request schemas; no mode results enter this API."""
from typing import Any
from pydantic import BaseModel, ConfigDict, Field, model_validator

from .ipc_protocol import public_id, validate_command


class CommandSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    request_id: str = Field(min_length=1, max_length=64)
    command_type: str
    parameters: dict[str, Any]

    @model_validator(mode="after")
    def approved(self):
        validate_command(self.model_dump())
        return self


class CancellationSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    request_id: str = Field(min_length=1, max_length=64)

    @model_validator(mode="after")
    def valid_identifier(self):
        if not public_id(self.request_id):
            raise ValueError("INVALID_REQUEST")
        return self


class UserAuthRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9._-]+$")
    password: str = Field(min_length=8, max_length=128)


class PairingCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    device_name: str = Field(default="Companion Device", min_length=1, max_length=64)
    ttl_seconds: int = Field(default=300, ge=30, le=900)


class PairingClaimRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    pairing_code: str = Field(min_length=6, max_length=16)
    device_name: str = Field(min_length=1, max_length=64)


class RagAskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    query: str = Field(min_length=1, max_length=1000)
    top_k: int = Field(default=3, ge=1, le=10)
