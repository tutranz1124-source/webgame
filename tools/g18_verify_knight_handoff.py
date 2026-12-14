"""Verify the immutable G18 acquisition artifact; emit source rig handoff, not runtime acceptance."""
import hashlib
import json
import pathlib
import struct
import sys
import zipfile

ZIP_SHA = '2e635c99c10dc2f8e0ec9bc770b98815de8fc5aed9043335b04c79c44100f2ef'
GLB_SHA = '60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168'
LICENSE_SHA = 'ae322141814056dda0deea7540d74c41d87aee1da319977cd1bd84ee5a923629'
SOURCE_REF = '672074b73ba276876a19e8816ecdc5241817ab47'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify(path):
    require(path.stat().st_size == 1187875, 'unexpected ZIP size')
    require(sha(path.read_bytes()) == ZIP_SHA, 'ZIP SHA256 mismatch')
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        require(sorted(i.filename for i in entries) == ['Knight.glb', 'LICENSE.txt', 'manifest.json'], 'unexpected ZIP entries')
        require(sum(i.file_size for i in entries) <= 4_000_000, 'uncompressed size limit')
        require(archive.testzip() is None, 'ZIP CRC failure')
        glb = archive.read('Knight.glb')
        license_bytes = archive.read('LICENSE.txt')
        manifest = json.loads(archive.read('manifest.json'))
    require(len(glb) == 3659532 and sha(glb) == GLB_SHA, 'Knight pin mismatch')
    require(sha(license_bytes) == LICENSE_SHA, 'license pin mismatch')
    require(manifest['sourceRef'] == SOURCE_REF and manifest['license'] == 'CC0-1.0', 'source provenance mismatch')
    require(manifest['outputSha256'] == GLB_SHA and manifest['originalSha256'] == GLB_SHA and manifest['licenseSha256'] == LICENSE_SHA, 'manifest hash mismatch')
    magic, version, length = struct.unpack_from('<4sII', glb)
    require((magic, version, length) == (b'glTF', 2, len(glb)), 'GLB header mismatch')
    size, kind = struct.unpack_from('<II', glb, 12)
    require(kind == 0x4E4F534A and size % 4 == 0 and 20 + size + 8 <= length, 'JSON chunk mismatch')
    doc = json.loads(glb[20:20 + size])
    bin_size, bin_kind = struct.unpack_from('<II', glb, 20 + size)
    require(bin_kind == 0x004E4942 and 28 + size + bin_size == length, 'BIN chunk mismatch')
    require(all('uri' not in x for x in doc['buffers'] + doc.get('images', [])), 'unexpected external resource')
    nodes = doc['nodes']
    require(len(doc['skins']) == 1, 'skin count mismatch')
    bones = sorted(nodes[i]['name'] for i in doc['skins'][0]['joints'])
    require(len(bones) == len(set(bones)) == 41 and bones == sorted(manifest['bones']), 'bone inventory mismatch')
    clips = doc['animations']
    require(len(clips) == 76 and [(a['name'], len(a['channels'])) for a in clips] == [(a['name'], a['channels']) for a in manifest['clips']], 'clip inventory mismatch')
    sockets = {n['name']: {'index': i, 'attachedProps': [nodes[c]['name'] for c in n.get('children', [])]} for i, n in enumerate(nodes) if n.get('name') in ('handslot.l', 'handslot.r')}
    require(set(sockets) == {'handslot.l', 'handslot.r'}, 'socket inventory mismatch')
    return {'status': 'source bytes verified; runtime acceptance pending', 'sourceRef': SOURCE_REF, 'zipSha256': ZIP_SHA, 'glbSha256': GLB_SHA, 'licenseSha256': LICENSE_SHA, 'bones': bones, 'clipSeconds': {a['name']: max(doc['accessors'][s['input']]['max'][0] for s in a['samplers']) for a in clips}, 'sockets': sockets, 'skinnedMeshes': [n['name'] for n in nodes if 'mesh' in n and 'skin' in n], 'unskinnedMeshes': [n['name'] for n in nodes if 'mesh' in n and 'skin' not in n]}


if __name__ == '__main__':
    try:
        if len(sys.argv) != 2:
            raise ValueError('usage: python g18_verify_knight_handoff.py <pinned ZIP>')
        print(json.dumps(verify(pathlib.Path(sys.argv[1])), indent=2, sort_keys=True))
    except (OSError, ValueError, KeyError, TypeError, IndexError, struct.error, zipfile.BadZipFile) as exc:
        print(f'FAIL: {exc}', file=sys.stderr)
        sys.exit(1)
