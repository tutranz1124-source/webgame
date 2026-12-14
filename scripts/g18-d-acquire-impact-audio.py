"""Acquire and inventory the official Kenney Impact Sounds CC0 archive.
No untrusted paths are extracted, no runtime dependency or imported code.
"""
import hashlib
import html
import re
import io
import json
import pathlib
import stat
import urllib.request
import urllib.parse
import zipfile

PAGE = "https://kenney.nl/assets/impact-sounds"
LIMIT = 5 * 1024 * 1024
OUT = pathlib.Path("g18-d-audio-evidence")
def sha(data):
    return hashlib.sha256(data).hexdigest()
def approved_url(url):
    p = urllib.parse.urlsplit(url)
    return (p.scheme == "https" and p.netloc in ("kenney.nl", "www.kenney.nl")
            and not p.query and not p.fragment
            and p.path.startswith("/media/pages/assets/impact-sounds/")
            and p.path.endswith("/kenney_impact-sounds.zip")
            and ".." not in pathlib.PurePosixPath(p.path).parts)
class OfficialRedirect(urllib.request.HTTPRedirectHandler):
    max_redirections = 2
    max_repeats = 1
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not approved_url(newurl):
            p = urllib.parse.urlsplit(newurl)
            raise RuntimeError("Unapproved redirect host/path: " + str(p.hostname) + p.path)
        return super().redirect_request(req, fp, code, msg, headers, newurl)
def require(ok, reason):
    if not ok:
        raise ValueError(reason)
def discover(opener):
    # The historical download link redirects to the landing page. Read only
    # the official landing page, never execute its scripts or follow other hosts.
    with opener.open(urllib.request.Request(PAGE, headers={"User-Agent": "BRIDGEBOUND-asset-review/1.0"}), timeout=30) as response:
        require(response.status == 200 and response.geturl() == PAGE, "unexpected landing page")
        data = response.read(1024 * 1024 + 1)
    require(len(data) <= 1024 * 1024, "landing page size")
    markup = html.unescape(data.decode("utf-8"))
    matches = re.findall(r'(?:https://(?:www\.)?kenney\.nl)?/media/pages/assets/impact-sounds/[^"\s<>\x27]+/kenney_impact-sounds\.zip', markup)
    urls = {urllib.parse.urljoin(PAGE, value) for value in matches}
    urls = sorted(url for url in urls if approved_url(url))
    require(len(urls) == 1, "official page does not expose one approved archive URL; no mirrors")
    return urls[0]
def main():
    opener = urllib.request.build_opener(OfficialRedirect())
    source_url = discover(opener)
    print("G18_D_AUDIO_OFFICIAL_URL", source_url)
    with opener.open(urllib.request.Request(source_url, headers={"User-Agent": "BRIDGEBOUND-asset-review/1.0"}), timeout=30) as response:
        require(response.status == 200 and approved_url(response.geturl()), "unexpected source")
        final_url = response.geturl()
        raw = response.read(LIMIT + 1)
    require(0 < len(raw) <= LIMIT, "archive size")
    OUT.mkdir(exist_ok=False)
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        infos = archive.infolist()
        require(len(infos) <= 256, "member count")
        require(sum(i.file_size for i in infos) <= 12 * 1024 * 1024, "uncompressed limit")
        seen, rows, licenses = set(), [], []
        for i in infos:
            p = pathlib.PurePosixPath(i.filename)
            require(not p.is_absolute() and ".." not in p.parts and "\\" not in i.filename and ":" not in i.filename, "unsafe member path")
            require(i.filename.casefold() not in seen, "duplicate member")
            seen.add(i.filename.casefold())
            mode = i.external_attr >> 16
            require(stat.S_IFMT(mode) in (0, stat.S_IFREG, stat.S_IFDIR), "unexpected file type")
            if i.is_dir():
                continue
            require(not i.flag_bits & 1 and i.file_size <= 512 * 1024, "encrypted or oversized member")
            require(i.file_size <= 200 * max(i.compress_size, 1), "compression ratio")
            suffix = p.suffix.lower()
            require(suffix in (".ogg", ".txt", ".md", ".png", ".pdf", ".url"), "unexpected member extension")
            data = archive.read(i)
            require(len(data) == i.file_size, "member length")
            if suffix == ".ogg":
                require(data.startswith(b"OggS"), "invalid Ogg header")
                rows.append({"path":i.filename,"bytes":len(data),"sha256":sha(data)})
            elif "license" in p.name.lower() and suffix in (".txt",".md"):
                license_text = data.decode("utf-8-sig")
                require("cc0" in license_text.lower() and "kenney" in license_text.lower(), "license evidence mismatch")
                licenses.append((i.filename, data))
        require(len(rows) == 130 and len(licenses) == 1, "expected official pack inventory")
        license_path, license_data = licenses[0]
        (OUT / "LICENSE.txt").write_bytes(license_data)
        # Select a small review set from real inventory, not guessed exact filenames.
        selected = []
        for group in ("punch", "metal", "soft"):
            candidates = [r for r in rows if "impact" in pathlib.PurePosixPath(r["path"]).name.lower() and group in pathlib.PurePosixPath(r["path"]).name.lower()]
            require(candidates, "missing impact group " + group)
            for r in sorted(candidates, key=lambda r: r["path"])[:2]:
                name = pathlib.PurePosixPath(r["path"]).name
                require(not (OUT/name).exists(), "candidate basename collision")
                (OUT/name).write_bytes(archive.read(r["path"]))
                selected.append(dict(r, reviewGroup=group, output=name, outputSha256=r["sha256"]))
    report = {"creator":"Kenney","license":"CC0-1.0","pack":"Impact Sounds 1.0","sourcePage":PAGE,"archiveUrl":source_url,"resolvedArchiveUrl":final_url,"archiveBytes":len(raw),"archiveSha256":sha(raw),"licensePath":license_path,"licenseSha256":sha(license_data),"transform":"none; exact source bytes","inventory":rows,"reviewCandidates":selected}
    (OUT/"manifest.json").write_text(json.dumps(report, indent=2)+"\n")
    print("G18_D_AUDIO_ACQUIRED "+json.dumps({k:v for k,v in report.items() if k!="inventory"}))
if __name__ == "__main__":
    main()
