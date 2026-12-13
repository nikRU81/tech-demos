"""Build a standalone TV APK. Use --unsigned for a build without a local key."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import json
import os
import re
import subprocess
import argparse
from zipfile import ZipFile
from xml.etree.ElementTree import parse

root = Path(__file__).resolve().parent
game = root.parent
parser = argparse.ArgumentParser()
parser.add_argument('--sdk', default=os.environ.get('ANDROID_HOME'))
parser.add_argument('--tools', help='Location of aapt2, d8, zipalign and apksigner')
parser.add_argument('--prepare', action='store_true', help='Render TV textures locally in Chrome at build time')
parser.add_argument('--unsigned', action='store_true')
parser.add_argument('--signing-dir', help='External directory with orbita.p12 and password')
parser.add_argument('--previous', help='Existing release for certificate comparison')
args = parser.parse_args()
if not args.sdk:
    parser.error('Set ANDROID_HOME or pass --sdk')
sdk = Path(args.sdk).expanduser().resolve()
tools = Path(args.tools).resolve() if args.tools else sdk / 'build-tools/35.0.0'
android = sdk / 'platforms/android-35/android.jar'
if not android.exists():
    android = sdk / 'android-35/android.jar'
if not (tools / 'aapt2').exists() or not android.exists():
    parser.error('Android build tools and the API 35 platform must be installed')
output = game / '.local'
output.mkdir(exist_ok=True)
dist = output / 'tv-dist'
manifest = parse(root/'AndroidManifest.xml').getroot()
namespace = '{http://schemas.android.com/apk/res/android}'
version = manifest.attrib[namespace+'versionName']
version_code = manifest.attrib[namespace+'versionCode']
apk = output / ('Orbita-TV-' + version + ('-unsigned' if args.unsigned else '') + '.apk')
if not args.unsigned:
    if not args.signing_dir or not args.previous:
        parser.error('Use --unsigned or provide --signing-dir and --previous')
    sign = Path(args.signing_dir).expanduser().resolve()
    previous = Path(args.previous).expanduser().resolve()
    if not all(p.is_file() for p in (sign/'orbita.p12', sign/'password', previous)):
        parser.error('Missing signing material or previous release')

def run(*args, cwd=root):
    subprocess.run(args, cwd=cwd, check=True)

def read(*args):
    return subprocess.check_output(args, cwd=root, text=True)

def digest(p):
    info = read(tools/'apksigner', 'verify', '--print-certs', p)
    return re.search(r'certificate SHA-256 digest: (\w+)', info).group(1)

run('bun', 'test', './tests/', cwd=game)
if args.prepare:
    run('node','tv/prepare.mjs',cwd=game)
    os.environ['ORBITA_PREPARED'] = '1'
run('bun','run','build:tv',cwd=game)
run('node','--check',dist/'remote.js')
with TemporaryDirectory(dir=output, prefix='.apk-') as folder:
    work = Path(folder)
    for name in ['classes','dex','tests']:
        (work/name).mkdir()
    run(tools/'aapt2','compile','--dir','res','-o',work/'res.zip')
    run(tools/'aapt2','link','-I',android,'--manifest','AndroidManifest.xml',
        '-A',dist,'-o',work/'base.apk',work/'res.zip')
    run('javac','--release','8','-classpath',android,'-d',work/'classes','Orbita.java','Pad.java')
    run('javac','--release','8','-classpath',work/'classes','-d',work/'tests','PadTest.java')
    run('java','-cp',os.pathsep.join(str(work/p) for p in ['tests','classes']),'com.nik81.orbita.PadTest')
    run(tools/'d8','--lib',android,'--min-api','28','--output',work/'dex',*(work/'classes').rglob('*.class'))
    run('zip','-q',work/'base.apk','classes.dex',cwd=work/'dex')
    run(tools/'zipalign','-f','4',work/'base.apk',work/'aligned.apk')
    signed = work / 'aligned.apk'
    if not args.unsigned:
        signed = work / 'checked.apk'
        run(tools/'apksigner','sign','--ks',sign/'orbita.p12','--ks-pass','file:'+str(sign/'password'),
            '--out',signed,work/'aligned.apk')
        run(tools/'apksigner','verify','--verbose',signed)
        if digest(signed) != digest(previous):
            raise RuntimeError('Different APK signer')
    run(tools/'zipalign','-c','4',signed)
    data = read(tools/'aapt2', 'dump', 'badging', signed)
    assert f"name='com.nik81.orbita' versionCode='{version_code}' versionName='{version}'" in data
    assert 'android.permission.INTERNET' not in data
    assert 'leanback-launchable-activity' in data
    lines = json.loads((game/'src/lines.json').read_text()) if os.environ.get('ORBITA_VOICE_DIR') else {}
    with ZipFile(signed) as archive:
        assert archive.testzip() is None
        for clip in lines:
            assert archive.getinfo('assets/voice/'+clip+'.mp3').file_size > 1200
        for asset in dist.rglob('*'):
            if asset.is_file():
                assert asset.read_bytes() == archive.read('assets/'+str(asset.relative_to(dist)))
        assert not any(x.endswith(('.p12','.keystore','.map','.onnx')) for x in archive.namelist())
    signed.replace(apk)
    print('PASS TV package, zip alignment, app id, no internet permission, TV launch,',len(lines),'voices')
    sha = hashlib.sha256(apk.read_bytes()).hexdigest()
    (output/(apk.name+'.sha256')).write_text(sha+'  '+apk.name+'\n')
    print(apk.name, apk.stat().st_size, 'bytes', sha)
