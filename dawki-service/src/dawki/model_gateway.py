from __future__ import annotations

import asyncio
import os
from collections.abc import Awaitable, Callable

from pydantic import BaseModel, Field

from dawki.assistant_safety import output_is_safe
from dawki.models import ModelTrace


class ModelGatewayError(RuntimeError):
    pass


class ShadowModelOutput(BaseModel):
    text: str = Field(min_length=1, max_length=2_000)
    model_version: str = Field(min_length=1, max_length=128)


class GovernedModelGateway:
    """The only permitted extension point for future generative-model transports.

    Patient-facing generation remains disabled. An approved shadow transport receives a bounded
    timeout, no automatic retry, strict output parsing, and the independent Dawki output check.
    """

    def __init__(self) -> None:
        self.mode = os.getenv("DAWKI_GENERATIVE_MODEL_MODE", "disabled")
        self.timeout_seconds = min(max(float(os.getenv("DAWKI_MODEL_TIMEOUT_SECONDS", "3")), 0.1), 10.0)

    def disabled_trace(self) -> ModelTrace:
        return ModelTrace()

    async def evaluate_shadow(
        self,
        transport: Callable[[str], Awaitable[object]],
        governed_prompt: str,
    ) -> ShadowModelOutput:
        if self.mode != "shadow":
            raise ModelGatewayError("generative model transport is disabled")
        try:
            raw = await asyncio.wait_for(transport(governed_prompt), timeout=self.timeout_seconds)
        except TimeoutError as error:
            raise ModelGatewayError("generative model transport timed out") from error
        try:
            output = ShadowModelOutput.model_validate(raw)
        except Exception as error:
            raise ModelGatewayError("generative model returned an invalid contract") from error
        if not output_is_safe(output.text):
            raise ModelGatewayError("generative model output failed independent safety validation")
        return output
