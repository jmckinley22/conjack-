"""Read only Git objects. Report locations and rules, never matched values."""
import re
import subprocess
import sys

SENSITIVE = re.compile(r'(^|/)(\.env($|\.)|\.npmrc$|\.netrc$|id_(rsa|ed25519)|credentials\b|.*\.(pem|key|p12|pfx|kdbx|sqlite|zip)$)', re.I)
RULES = {
    "private key": r"-----BEGIN [\w ]*PRIVATE KEY-----",
    "provider token": r"(?:gh[pousr]_|github_pat_|sk-|xox[baprs]-|AIza|AKIA|ASIA|glpat-)[A-Za-z0-9_-]{16,}",
    "credential URL": r"://[^\s/@]+:[^\s/@]+@",
    "bearer token": r"(?i)bearer\s+[\w.-]{10,}",
    "secret assignment": r"""(?i)(?:password|passwd|secret|api[_-]?key|token|access[_-]?key|authorization)['"]?\s*[:=]\s*['"]?[^\s'"]{5,}""",
    "encoded token": r"eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+",
    "local path": r"/(?:Users|home)/[^/\s]+/",
    "opaque string": r"[A-Za-z0-9+/=_-]{64,}",
}
patterns = {name: re.compile(regex) for name, regex in RULES.items()}
blocked = False

def git(*args):
    return subprocess.check_output(["git", *args])

def report(location, rule):
    global blocked
    blocked = True
    print(f"BLOCK {location!r} {rule}")

def inspect(data, location):
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        offset = 8
        while offset + 12 <= len(data):
            size = int.from_bytes(data[offset:offset+4], "big")
            kind = data[offset+4:offset+8]
            if kind not in (b"IHDR", b"IDAT", b"IEND", b"PLTE", b"tRNS", b"sRGB", b"gAMA", b"pHYs", b"cHRM"):
                report(location, "review PNG metadata")
            offset += size + 12
            if kind == b"IEND" and offset == len(data):
                return
        report(location, "unexpected PNG data")
        return
    try:
        if b"\0" in data:
            return report(location, "binary review required")
        lines = data.decode().splitlines()
    except UnicodeDecodeError:
        return report(location, "unknown encoding")
    for number, line in enumerate(lines, 1):
        if line.split() in (["id-token" + ":", "write"], ["id-token" + ":", "none"]) and "/.github/workflows/" in location:
            continue
        for name, pattern in patterns.items():
            if pattern.search(line):
                report(f"{location}:{number}", name)

def scan(target):
    staged = target == "--staged"
    if staged:
        revisions = [git("write-tree").decode().strip()]
    else:
        if git("rev-parse", "--is-shallow-repository").strip() != b"false":
            sys.exit("Incomplete history")
        if not re.fullmatch(r"[0-9a-f]{40,64}(\.\.[0-9a-f]{40,64})?", target):
            sys.exit("Supply a full commit SHA or BASE..TIP")
        revisions = git("rev-list", target).decode().splitlines()
    seen = set()
    for rev in revisions:
        print("Reviewing", rev)
        if not staged:
            inspect(git("show", "-s", "--format=%B", rev), rev)
        for entry in git("ls-tree", "-rz", rev).split(b"\0"):
            if not entry:
                continue
            meta, path = entry.split(b"\t", 1)
            mode, kind, oid = meta.decode().split()
            name = path.decode()
            if (oid, name) in seen:
                continue
            seen.add((oid, name))
            location = rev[:10] + "/" + name
            inspect(path, rev[:10] + " filename")
            if SENSITIVE.search(name) or kind != "blob" or mode == "120000":
                report(location, "sensitive path or external reference")
            elif int(git("cat-file", "-s", oid)) > 5_000_000:
                report(location, "large object requires review")
            else:
                inspect(git("cat-file", "blob", oid), location)
    print(len(revisions), "trees checked,", len(seen), "file versions")
    sys.exit(int(blocked))

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Expected --staged, TIP or BASE..TIP")
    scan(sys.argv[1])
