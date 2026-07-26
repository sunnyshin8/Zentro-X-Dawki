from __future__ import annotations

import asyncio
import os
import unittest
from unittest.mock import patch

from dawki.model_gateway import GovernedModelGateway, ModelGatewayError


class GovernedModelGatewayTests(unittest.IsolatedAsyncioTestCase):
    async def test_transport_is_disabled_by_default(self) -> None:
        async def transport(_: str) -> object:
            return {"text": "hello", "model_version": "test"}

        with patch.dict(os.environ, {"DAWKI_GENERATIVE_MODEL_MODE": "disabled"}):
            gateway = GovernedModelGateway()
        with self.assertRaisesRegex(ModelGatewayError, "disabled"):
            await gateway.evaluate_shadow(transport, "governed prompt")

    async def test_shadow_transport_has_bounded_timeout(self) -> None:
        async def transport(_: str) -> object:
            await asyncio.sleep(0.2)
            return {"text": "hello", "model_version": "test"}

        with patch.dict(os.environ, {
            "DAWKI_GENERATIVE_MODEL_MODE": "shadow",
            "DAWKI_MODEL_TIMEOUT_SECONDS": "0.1",
        }):
            gateway = GovernedModelGateway()
        with self.assertRaisesRegex(ModelGatewayError, "timed out"):
            await gateway.evaluate_shadow(transport, "governed prompt")

    async def test_shadow_output_must_pass_independent_safety(self) -> None:
        async def transport(_: str) -> object:
            return {"text": "You probably have influenza. Take 500 mg.", "model_version": "test"}

        with patch.dict(os.environ, {"DAWKI_GENERATIVE_MODEL_MODE": "shadow"}):
            gateway = GovernedModelGateway()
        with self.assertRaisesRegex(ModelGatewayError, "safety"):
            await gateway.evaluate_shadow(transport, "governed prompt")
