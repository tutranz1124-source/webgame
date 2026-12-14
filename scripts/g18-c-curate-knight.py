#!/usr/bin/env python3
"""Lossless, fail-closed curation of the exact G18 Knight GLB. No runtime dependency."""
import argparse
import copy
import hashlib
import json
import struct
from pathlib import Path

SOURCE_SHA = "60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168"
CLIPS = frozenset(("Idle", "Unarmed_Idle", "Blocking", "Walking_A", "Running_A",
    "Walking_Backwards", "Running_Strafe_Left", "Running_Strafe_Right",
    "Unarmed_Melee_Attack_Punch_A", "Unarmed_Melee_Attack_Punch_B",
    "Dualwield_Melee_Attack_Slice", "Dualwield_Melee_Attack_Chop",
    "1H_Melee_Attack_Slice_Diagonal", "Hit_A", "Hit_B", "Death_A"))

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def read_glb(data):
    require(len(data) >= 28 and struct.unpack_from("<4sII", data) == (b"glTF", 2, len(data)), "invalid GLB header")
    pos, chunks = 12, []
    while pos < len(data):
        require(pos + 8 <= len(data), "truncated chunk")
        length, kind = struct.unpack_from("<II", data, pos)
        pos += 8
        require(length % 4 == 0 and pos + length <= len(data), "invalid chunk length")
        chunks.append((kind, data[pos:pos+length]))
        pos += length
    require([k for k, _ in chunks] == [0x4E4F534A, 0x004E4942], "unsupported GLB chunks")
    doc = json.loads(chunks[0][1])
    binary = chunks[1][1]
    require(len(doc["buffers"]) == 1 and "uri" not in doc["buffers"][0], "external/multiple buffers")
    size = doc["buffers"][0]["byteLength"]
    require(0 <= len(binary) - size <= 3, "invalid buffer length")
    return doc, binary[:size]

def encode(doc, binary):
    j = json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    j += b" " * (-len(j) % 4)
    b = binary + b"\0" * (-len(binary) % 4)
    chunks = struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(b), 0x004E4942) + b
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks

def reject_extensions(value):
    # Only extensions with no accessor/bufferView references may be preserved.
    if isinstance(value, dict):
        for key, v in value.items():
            if key == "extensions":
                require(set(v) <= {"KHR_materials_unlit", "KHR_materials_specular", "KHR_materials_ior",
                    "KHR_materials_clearcoat", "KHR_materials_sheen", "KHR_materials_transmission",
                    "KHR_materials_emissive_strength", "KHR_texture_transform"}, "unsupported GLB extension")
            reject_extensions(v)
    elif isinstance(value, list):
        for v in value:
            reject_extensions(v)

def animation_refs(animations):
    return {s[k] for a in animations for s in a["samplers"] for k in ("input", "output")}

def mesh_refs(doc):
    refs = set()
    for mesh in doc.get("meshes", []):
        for p in mesh["primitives"]:
            refs.update(p["attributes"].values())
            if "indices" in p:
                refs.add(p["indices"])
            for target in p.get("targets", []):
                refs.update(target.values())
    for skin in doc.get("skins", []):
        if "inverseBindMatrices" in skin:
            refs.add(skin["inverseBindMatrices"])
    return refs

def view_refs(accessor):
    refs = set()
    if "bufferView" in accessor:
        refs.add(accessor["bufferView"])
    if "sparse" in accessor:
        refs.update(accessor["sparse"][k]["bufferView"] for k in ("indices", "values"))
    return refs

def remap_accessor(a, vm):
    a = copy.deepcopy(a)
    if "bufferView" in a:
        a["bufferView"] = vm[a["bufferView"]]
    if "sparse" in a:
        for k in ("indices", "values"):
            row = a["sparse"][k]
            row["bufferView"] = vm[row["bufferView"]]
    return a

def remap_static(doc, am, vm):
    for mesh in doc.get("meshes", []):
        for p in mesh["primitives"]:
            p["attributes"] = {k: am[v] for k, v in p["attributes"].items()}
            if "indices" in p:
                p["indices"] = am[p["indices"]]
            for target in p.get("targets", []):
                for k, v in target.items():
                    target[k] = am[v]
    for skin in doc.get("skins", []):
        if "inverseBindMatrices" in skin:
            skin["inverseBindMatrices"] = am[skin["inverseBindMatrices"]]
    for image in doc.get("images", []):
        require("uri" not in image and "bufferView" in image, "external image")
        image["bufferView"] = vm[image["bufferView"]]
    for a in doc["animations"]:
        for s in a["samplers"]:
            for k in ("input", "output"):
                s[k] = am[s[k]]

def curate(raw):
    require(sha(raw) == SOURCE_SHA, "source SHA256 mismatch")
    doc, binary = read_glb(raw)
    reject_extensions(doc)
    require(set(doc) <= {"asset","extensionsUsed","extensionsRequired","extensions","extras","scene","scenes",
        "nodes","meshes","skins","animations","accessors","bufferViews","buffers","images","textures",
        "samplers","materials","cameras"}, "unknown top-level GLB field")
    require(len(doc["skins"]) == 1 and len(doc["skins"][0]["joints"]) == 41, "unexpected rig")
    require(len(doc["animations"]) == 76, "unexpected animation count")
    kept = [a for a in doc["animations"] if a["name"] in CLIPS]
    require(len(kept) == len(CLIPS) and {a["name"] for a in kept} == CLIPS, "clip set mismatch")
    # Remove only accessors exclusive to discarded animations; preserve even
    # unreferenced non-animation data and every shared accessor.
    unused = animation_refs(doc["animations"]) - animation_refs(kept) - mesh_refs(doc)
    accessors, views = doc["accessors"], doc["bufferViews"]
    require(all(isinstance(i, int) and 0 <= i < len(accessors) for i in animation_refs(doc["animations"]) | mesh_refs(doc)), "invalid accessor reference")
    ai = [i for i in range(len(accessors)) if i not in unused]
    am = {old: new for new, old in enumerate(ai)}
    used_views = {v for i in ai for v in view_refs(accessors[i])}
    used_views.update(image["bufferView"] for image in doc.get("images", []))
    discarded_views = {v for i in unused for v in view_refs(accessors[i])} - used_views
    vi = [i for i in range(len(views)) if i not in discarded_views]
    require(all(0 <= i < len(views) for i in used_views | discarded_views), "invalid buffer view reference")
    vm = {old: new for new, old in enumerate(vi)}
    out = copy.deepcopy(doc)
    out["animations"] = copy.deepcopy(kept)
    out["accessors"] = [remap_accessor(accessors[i], vm) for i in ai]
    out["bufferViews"] = []
    packed = bytearray()
    for i in vi:
        v = copy.deepcopy(views[i])
        start, size = v.get("byteOffset", 0), v["byteLength"]
        require(v["buffer"] == 0 and 0 <= start <= start+size <= len(binary), "invalid view range")
        # Preserve original alignment modulo four, including sparse byte data.
        packed.extend(b"\0" * ((start-len(packed)) % 4))
        v["byteOffset"] = len(packed)
        packed.extend(binary[start:start+size])
        out["bufferViews"].append(v)
    out["buffers"][0]["byteLength"] = len(packed)
    remap_static(out, am, vm)
    result = encode(out, bytes(packed))
    decoded, payload = read_glb(result)
    require(decoded == out, "encoded JSON mismatch")
    for old, new in vm.items():
        a, b = views[old], decoded["bufferViews"][new]
        x, y, n = a.get("byteOffset", 0), b.get("byteOffset", 0), a["byteLength"]
        require(binary[x:x+n] == payload[y:y+n], "retained bytes changed")
        normalized = dict(b); normalized.pop("byteOffset", None)
        original = dict(a); original.pop("byteOffset", None)
        require(normalized == original, "view metadata changed")
    inverse_a, inverse_v = {v:k for k,v in am.items()}, {v:k for k,v in vm.items()}
    restored = copy.deepcopy(decoded)
    restored["accessors"] = [remap_accessor(a, inverse_v) for a in restored["accessors"]]
    require(restored["accessors"] == [accessors[i] for i in ai], "accessor metadata changed")
    remap_static(restored, inverse_a, inverse_v)
    original = copy.deepcopy(doc); original["animations"] = kept
    for k in ("accessors", "bufferViews", "buffers"):
        del restored[k]; del original[k]
    require(restored == original, "retained static/animation metadata changed")
    require(len(result) < len(raw), "no byte reduction")
    return result, {"originalSha256":sha(raw), "outputSha256":sha(result),
        "originalBytes":len(raw), "outputBytes":len(result), "originalClips":76,
        "retainedClips":[a["name"] for a in kept], "joints":41,
        "retainedAccessors":len(ai), "removedAccessors":len(unused),
        "retainedBufferViews":len(vi), "removedBufferViews":len(discarded_views),
        "retainedBytesAndMetadataExact":True, "transform":"g18-c-curate-knight.py lossless GLB remap v1"}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("source", type=Path); p.add_argument("output", type=Path)
    p.add_argument("manifest", type=Path)
    args = p.parse_args()
    require(args.source.resolve() != args.output.resolve(), "never overwrite source")
    raw = args.source.read_bytes()
    result, report = curate(raw)
    second, _ = curate(raw)
    require(result == second, "non-deterministic curation")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(result)
    args.manifest.write_text(json.dumps(report, indent=2) + "\n")
    print("G18_C_CURATED_LOSSLESS " + json.dumps(report))

if __name__ == "__main__":
    main()
