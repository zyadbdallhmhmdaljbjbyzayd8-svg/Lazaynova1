"""Safe, exclusive checkpoint storage for LAZAYNOVA native CHAT."""

import hashlib
import tempfile
import errno
import ctypes
import json
import os
import stat
from pathlib import Path

import torch


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _validate_payload(payload, model=None, expected_config=None,
                      expected_digest=None, expected_track=None,
                      expected_format=None):
    if not isinstance(payload, dict):
        raise ValueError("Checkpoint payload must be a dictionary")

    required = {
        "format", "model_track", "config",
        "dataset_sha256", "model_state", "metadata",
    }
    if not required.issubset(payload):
        raise ValueError("Checkpoint is missing required fields")

    if expected_format is not None and payload["format"] != expected_format:
        raise ValueError("Checkpoint format mismatch")

    if expected_track is not None and payload["model_track"] != expected_track:
        raise ValueError("Checkpoint model track mismatch")

    digest = payload["dataset_sha256"]
    if not isinstance(digest, str) or len(digest) != 64:
        raise ValueError("Invalid dataset SHA256")

    try:
        int(digest, 16)
    except ValueError as exc:
        raise ValueError("Invalid dataset SHA256") from exc

    if expected_digest is not None and digest != expected_digest:
        raise ValueError("Checkpoint dataset SHA256 mismatch")

    config = payload["config"]
    metadata = payload["metadata"]

    if not isinstance(config, dict) or not isinstance(metadata, dict):
        raise ValueError("Invalid checkpoint config or metadata")

    # Require JSON-compatible metadata/config; disallow NaN and Infinity.
    json.dumps(config, allow_nan=False)
    json.dumps(metadata, allow_nan=False)

    state = payload["model_state"]
    if not isinstance(state, dict) or not state:
        raise ValueError("Checkpoint model state is empty or invalid")

    if model is not None:
        expected = model.state_dict()

        if expected.keys() != state.keys():
            raise ValueError("Checkpoint state keys mismatch")

        for key, reference in expected.items():
            value = state[key]

            if not isinstance(value, torch.Tensor):
                raise ValueError(f"Invalid tensor: {key}")

            if value.shape != reference.shape:
                raise ValueError(f"Checkpoint tensor shape mismatch: {key}")

            if value.dtype != reference.dtype:
                raise ValueError(f"Checkpoint tensor dtype mismatch: {key}")

            if value.is_floating_point():
                if not torch.isfinite(value).all().item():
                    raise ValueError(f"Non-finite checkpoint tensor: {key}")

    if expected_config is not None and config != expected_config:
        raise ValueError("Checkpoint config mismatch")

    return payload



def _rename_noreplace(source, destination):
    """Atomically publish a same-filesystem file without replacing a target."""
    libc = ctypes.CDLL(None, use_errno=True)

    try:
        renameat2 = libc.renameat2
    except AttributeError as exc:
        raise OSError(
            errno.ENOSYS,
            "renameat2 is unavailable; refusing unsafe publication",
        ) from exc

    renameat2.argtypes = [
        ctypes.c_int,
        ctypes.c_char_p,
        ctypes.c_int,
        ctypes.c_char_p,
        ctypes.c_uint,
    ]
    renameat2.restype = ctypes.c_int

    # Linux/Android constants:
    # AT_FDCWD = -100, RENAME_NOREPLACE = 1
    result = renameat2(
        -100,
        os.fsencode(str(source)),
        -100,
        os.fsencode(str(destination)),
        1,
    )

    if result != 0:
        error_number = ctypes.get_errno()
        raise OSError(
            error_number,
            os.strerror(error_number),
            str(destination),
        )


def save_checkpoint(path, model, config, dataset_digest,
                    metadata, model_track, checkpoint_format):
    """
    Save, verify, then atomically publish without replacing an existing file.

    A crash before publication may leave a hidden temporary file.
    Such files are never treated as valid checkpoints or auto-deleted.
    """
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    payload = {
        "format": checkpoint_format,
        "model_track": model_track,
        "config": dict(config),
        "dataset_sha256": dataset_digest,
        "model_state": {
            key: value.detach().cpu().clone()
            for key, value in model.state_dict().items()
        },
        "metadata": dict(metadata),
    }

    _validate_payload(
        payload,
        model=model,
        expected_config=config,
        expected_digest=dataset_digest,
        expected_track=model_track,
        expected_format=checkpoint_format,
    )

    fd, temporary_name = tempfile.mkstemp(
        prefix=f".{path.name}.",
        suffix=".tmp",
        dir=str(path.parent),
    )
    temporary_path = Path(temporary_name)
    published = False

    try:
        with os.fdopen(fd, "wb") as stream:
            torch.save(payload, stream)
            stream.flush()
            os.fsync(stream.fileno())

        # Validate the actual serialized bytes before publication.
        verified_payload = torch.load(
            temporary_path,
            map_location="cpu",
            weights_only=True,
        )
        _validate_payload(
            verified_payload,
            model=model,
            expected_config=config,
            expected_digest=dataset_digest,
            expected_track=model_track,
            expected_format=checkpoint_format,
        )

        temporary_hash = sha256_file(temporary_path)
        temporary_size = temporary_path.stat().st_size

        # Atomic, exclusive publication. Existing targets are never replaced.
        _rename_noreplace(temporary_path, path)
        published = True

        # Persist directory metadata where the filesystem supports it.
        directory_synced = False
        try:
            dir_fd = os.open(path.parent, os.O_RDONLY)
            try:
                os.fsync(dir_fd)
                directory_synced = True
            finally:
                os.close(dir_fd)
        except OSError:
            # Publication succeeded, but crash durability is not confirmed.
            directory_synced = False

        return {
            "path": str(path),
            "sha256": temporary_hash,
            "size_bytes": temporary_size,
            "verified": True,
            "atomic_publish": True,
            "directory_synced": directory_synced,
        }

    except Exception:
        # Never delete the final target here. Only remove our own temp file.
        if not published:
            try:
                temporary_path.unlink(missing_ok=True)
            except OSError:
                pass
        raise


def load_checkpoint(path, model, expected_config=None,
                    expected_digest=None, expected_track=None,
                    expected_format=None):
    """Validate the complete checkpoint before changing model weights."""
    path = Path(path)

    if not path.is_file():
        raise FileNotFoundError(f"Checkpoint not found: {path}")

    payload = torch.load(
        path,
        map_location="cpu",
        weights_only=True,
    )

    _validate_payload(
        payload,
        model=model,
        expected_config=expected_config,
        expected_digest=expected_digest,
        expected_track=expected_track,
        expected_format=expected_format,
    )

    # Apply weights only after every validation has passed.
    model.load_state_dict(payload["model_state"], strict=True)

    return {
        "metadata": payload["metadata"],
        "config": payload["config"],
        "dataset_sha256": payload["dataset_sha256"],
        "model_track": payload["model_track"],
        "format": payload["format"],
        "checkpoint_sha256": sha256_file(path),
    }
