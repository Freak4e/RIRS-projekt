"""Statically validate explicit Codex and MCP configuration files."""

import argparse
import json
import re
import tomllib
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit


CREDENTIAL = re.compile(r"(^|[_-])(token|password|secret|key)([_-]|$)", re.I)
CREDENTIAL_NAMES = {"authorization", "apikey", "clientsecret", "accesstoken", "privatekey"}
ENV_REFERENCE = re.compile(r"\$\{(?:env:|input:)?[A-Za-z_][\w.-]*\}")
CREDENTIAL_FLAG = re.compile(
    r"^--(?:api[-_]?key|token|password|client[-_]?secret|authorization)(?:=(.*))?$",
    re.I,
)


def is_credential(name):
    return name.lower() in CREDENTIAL_NAMES or bool(CREDENTIAL.search(name))


def is_literal(value):
    return isinstance(value, str) and bool(value.strip()) and not ENV_REFERENCE.fullmatch(value)


def configuration_findings(value):
    if isinstance(value, dict):
        for key, child in value.items():
            if is_credential(key) and is_literal(child):
                yield "Credential field contains a literal value. Use an environment reference."
            if key not in {"env_http_headers", "bearer_token_env_var", "env_vars"}:
                yield from configuration_findings(child)
    elif isinstance(value, list):
        for child in value:
            yield from configuration_findings(child)


def server_findings(server):
    if not isinstance(server, dict):
        yield "MCP server entry must be an object."
        return

    url, command = server.get("url"), server.get("command")
    if sum(value is not None for value in (url, command)) != 1:
        yield "MCP server entry requires exactly one URL or command."
    if url is not None:
        try:
            parts = urlsplit(url) if isinstance(url, str) else urlsplit("")
            loopback = parts.hostname in {"localhost", "127.0.0.1", "::1"}
            if not parts.hostname or (
                parts.scheme != "https" and not (parts.scheme == "http" and loopback)
            ):
                yield "MCP URL must use HTTPS or loopback HTTP."
            if parts.username is not None or any(
                is_credential(key) and is_literal(value) for key, value in parse_qsl(parts.query)
            ):
                yield "MCP URL contains embedded credentials."
        except ValueError:
            yield "Invalid MCP URL."
    if command is not None and (not isinstance(command, str) or not command.strip()):
        yield "MCP command must be a non-empty string."

    args = server.get("args", [])
    if not isinstance(args, list) or not all(isinstance(arg, str) for arg in args):
        yield "MCP arguments must be a list of strings."
        return
    for index, arg in enumerate(args):
        flag = CREDENTIAL_FLAG.fullmatch(arg)
        if flag:
            value = flag[1]
            if value is None and index + 1 < len(args):
                value = args[index + 1]
            if is_literal(value):
                yield "MCP arguments contain a literal credential."


def scan(path):
    if path.is_symlink():
        return ["Agent configuration must be a regular file."]
    if not path.exists():
        return []
    try:
        content = path.read_text(encoding="utf-8-sig")
        data = tomllib.loads(content) if path.suffix == ".toml" else json.loads(content)
    except (OSError, ValueError):
        return ["Invalid or unreadable agent configuration."]
    if not isinstance(data, dict):
        return ["Agent configuration must be an object."]

    findings = list(configuration_findings(data))
    for key in ("mcpServers", "mcp_servers", "servers"):
        servers = data.get(key, {})
        if not isinstance(servers, dict):
            findings.append("MCP server collection must be an object.")
            continue
        for server in servers.values():
            findings.extend(server_findings(server))
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="+", type=Path)
    args = parser.parse_args()
    failed = False
    for path in args.files:
        if not path.exists() and not path.is_symlink():
            continue
        findings = scan(path)
        if findings:
            failed = True
            for finding in findings:
                print(f"{path}: {finding}")
        else:
            print(f"{path}: passed static configuration checks")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
