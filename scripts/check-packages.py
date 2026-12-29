"""Check that both Android deliverables contain the same app as the iOS project."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree
import json
import plistlib

root = Path(__file__).resolve().parents[1]
ios = root/'ios/App/App'
outputs = root/'android/app/build/outputs'
config = json.loads((root/'capacitor.config.json').read_text())
assert 'server' not in config
assert config['appId'] == 'app.vibesync.studio'
for f in ['Info.plist','PrivacyInfo.xcprivacy']:
    assert plistlib.loads((ios/f).read_bytes())
for f in ios.rglob('*.storyboard'):
    ElementTree.parse(f)
project = (root/'ios/App/App.xcodeproj/project.pbxproj').read_text()
for ref in ['PrivacyInfo.xcprivacy in Resources','StudioExport.swift in Sources',config['appId']]:
    assert ref in project
for package,prefix in [('apk/debug/app-debug.apk','assets/'), ('bundle/release/app-release.aab','base/assets/')]:
    with ZipFile(outputs/package) as z:
        assert z.testzip() is None
        plugins = json.loads(z.read(prefix+'capacitor.plugins.json'))
        assert {p['pkg'] for p in plugins} == {'@capacitor/app','@capacitor/share'}
        files = [f for f in (root/'www').rglob('*') if f.is_file()]
        for f in files:
            key = f.relative_to(root/'www').as_posix()
            assert key not in ['sw.js', 'install.js']
            assert z.read(prefix+'public/'+key) == f.read_bytes() == (ios/'public'/key).read_bytes(), key
        for name in z.namelist():
            assert not name.lower().endswith(('.keystore','.jks','.p8','.p12'))
        print(package, 'verified',len(files),'assets')
