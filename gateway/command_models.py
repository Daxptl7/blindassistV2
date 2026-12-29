"""Small, content-free internal commands. Source labels are not authentication."""
from dataclasses import dataclass, field
from enum import Enum
import re
from types import MappingProxyType
from typing import Any, Mapping

from .operation_state import OperationState


class CommandType(str, Enum):
    GET_STATUS = "GET_STATUS"
    GET_CAPABILITIES = "GET_CAPABILITIES"
    START_MODE = "START_MODE"
    CANCEL_OPERATION = "CANCEL_OPERATION"
    SHUTDOWN_TERMINAL = "SHUTDOWN_TERMINAL"


class CommandSource(str, Enum):
    PHYSICAL_INPUT = "PHYSICAL_INPUT"
    FUTURE_MOBILE_REQUEST = "FUTURE_MOBILE_REQUEST"


class CommandValidationError(ValueError):
    """A safe error code, without caller-supplied payload in its message."""

    def __init__(self, code):
        self.code = code
        super().__init__(code)


def valid_request_id(value):
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,95}", value) is not None


_MODE_ALLOWED_EXTRA_KEYS = {
    "1": frozenset({"lang", "explain", "privacy"}),
    "2": frozenset({"prompt", "detailed", "privacy"}),
    "3": frozenset({"prompt", "detailed", "privacy"}),
    "4": frozenset({"text", "from_lang", "to_lang", "privacy"}),
    "5": frozenset({"max_seconds", "privacy"}),
    "6": frozenset({"max_seconds", "privacy"}),
    "7": frozenset({"action", "destination", "privacy"}),
    "8": frozenset({"privacy"}),
    "9": frozenset({"problem", "privacy"}),
}


def _validate_nonempty_str(value: Any, max_len: int) -> str:
    if not isinstance(value, str):
        raise CommandValidationError("INVALID_PARAMETERS")
    stripped = value.strip()
    if not stripped or len(value) > max_len:
        raise CommandValidationError("INVALID_PARAMETERS")
    return value


def _validate_start_mode_parameters(parameters: dict[str, Any]) -> None:
    if "mode" not in parameters:
        raise CommandValidationError("INVALID_PARAMETERS")
    mode = parameters["mode"]
    if not isinstance(mode, str) or len(mode) != 1:
        raise CommandValidationError("INVALID_MODE")
    extra_keys = set(parameters) - {"mode"}
    allowed_extra = _MODE_ALLOWED_EXTRA_KEYS.get(mode, frozenset())
    if not extra_keys.issubset(allowed_extra):
        raise CommandValidationError("INVALID_PARAMETERS")

    if "privacy" in parameters:
        if parameters["privacy"] not in ("PUBLIC", "PRIVATE"):
            raise CommandValidationError("INVALID_PARAMETERS")
    if "lang" in parameters:
        if parameters["lang"] not in ("eng", "hin", "guj"):
            raise CommandValidationError("INVALID_PARAMETERS")
    if "explain" in parameters and type(parameters["explain"]) is not bool:
        raise CommandValidationError("INVALID_PARAMETERS")
    if "detailed" in parameters and type(parameters["detailed"]) is not bool:
        raise CommandValidationError("INVALID_PARAMETERS")
    if "prompt" in parameters:
        _validate_nonempty_str(parameters["prompt"], 1000)
    if "problem" in parameters:
        _validate_nonempty_str(parameters["problem"], 500)
    if "text" in parameters:
        _validate_nonempty_str(parameters["text"], 1000)
    if "from_lang" in parameters and parameters["from_lang"] not in ("en", "hi", "gu"):
        raise CommandValidationError("INVALID_PARAMETERS")
    if "to_lang" in parameters and parameters["to_lang"] not in ("en", "hi", "gu"):
        raise CommandValidationError("INVALID_PARAMETERS")
    if ("from_lang" in parameters) != ("to_lang" in parameters):
        raise CommandValidationError("INVALID_PARAMETERS")
    if "from_lang" in parameters and parameters["from_lang"] == parameters["to_lang"]:
        raise CommandValidationError("INVALID_PARAMETERS")
    if "max_seconds" in parameters:
        val = parameters["max_seconds"]
        if type(val) is not int or not 5 <= val <= 300:
            raise CommandValidationError("INVALID_PARAMETERS")
    if "action" in parameters:
        if parameters["action"] not in ("location", "route"):
            raise CommandValidationError("INVALID_PARAMETERS")
    if "destination" in parameters:
        if parameters.get("action") != "route":
            raise CommandValidationError("INVALID_PARAMETERS")
        _validate_nonempty_str(parameters["destination"], 200)


@dataclass(frozen=True)
class CommandRequest:
    request_id: str
    command_type: CommandType
    source: CommandSource
    parameters: Mapping[str, Any] = field(default_factory=dict, repr=False)

    def __post_init__(self):
        if not valid_request_id(self.request_id):
            raise CommandValidationError("INVALID_REQUEST_ID")
        if not isinstance(self.command_type, CommandType):
            raise CommandValidationError("INVALID_COMMAND")
        if not isinstance(self.source, CommandSource):
            raise CommandValidationError("INVALID_SOURCE")
        if not isinstance(self.parameters, Mapping):
            raise CommandValidationError("INVALID_PARAMETERS")
        parameters = dict(self.parameters)
        if self.command_type == CommandType.START_MODE:
            _validate_start_mode_parameters(parameters)
        else:
            keys = {
                CommandType.GET_STATUS: set(),
                CommandType.GET_CAPABILITIES: set(),
                CommandType.CANCEL_OPERATION: {"target_request_id"},
                CommandType.SHUTDOWN_TERMINAL: set(),
            }[self.command_type]
            if parameters.keys() != keys:
                raise CommandValidationError("INVALID_PARAMETERS")
            if self.command_type == CommandType.CANCEL_OPERATION:
                if not valid_request_id(parameters["target_request_id"]):
                    raise CommandValidationError("INVALID_TARGET")
        object.__setattr__(self, "parameters", MappingProxyType(parameters))


@dataclass(frozen=True)
class ModeCapability:
    mode: str
    enabled: bool
    module_loaded: bool | None = None
    dependencies_available: bool | None = None
    hardware_available: bool | None = None
    hardware_validated: bool | None = None
    interactive_input_required: bool = True
    cancellation_supported: bool = False


@dataclass(frozen=True)
class CommandReceipt:
    request_id: str
    state: OperationState
    error_code: str | None = None
    mode: str | None = None
    # Detached metadata only; never a mode handler's return value or exception.
    data: dict = field(default_factory=dict, repr=False)
