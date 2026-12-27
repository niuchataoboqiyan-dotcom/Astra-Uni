from pathlib import Path
import subprocess
import zipfile,tarfile,hashlib,sys,stat,plistlib,json,urllib.request,shutil
b=Path('dist')
b.mkdir(exist_ok=True)
def download(name,url):
    dest=b/name
    if not dest.exists():
        with urllib.request.urlopen(url,timeout=120) as src,dest.open('wb') as f:shutil.copyfileobj(src,f)
    if hashlib.sha256(dest.read_bytes()).hexdigest()!=json.loads(Path('hashes.json').read_text())[name]:
        raise ValueError('Checksum mismatch: '+name)
    return dest
def runtime(kind):
    name='electron-v45.8.1-'+kind+'.zip'
    return zipfile.ZipFile(download(name,'https://github.com/electron/electron/releases/download/v45.8.1/'+name))
def binary(kind):
    name='openai-codex-0.178.0-'+kind+'.tgz'
    f=download(name,'https://registry.npmjs.org/@openai/codex/-/codex-0.178.0-'+kind+'.tgz')
    exe='codex.exe' if kind.startswith('win') else 'codex'
    with tarfile.open(f) as t:
        for m in t:
            if m.name.endswith('/bin/'+exe):return t.extractfile(m).read()
    raise ValueError('Missing Codex executable')
files=['device.cjs','team.cjs','studio.js','main.cjs','preload.cjs','index.html','ui.js','vault.cjs','core.cjs','attachments.cjs','en.json','package.json','icon.png','desktop.cjs','spin.js','workspace.css','workspace.js','preferences.js','air.js','air-icon.png','polish.css']
files.extend(p.relative_to('app').as_posix() for p in Path('app/vendor').rglob('*') if p.is_file())
version=json.loads(Path('app/package.json').read_text(encoding='utf-8'))['version']
def add_app(out,prefix):
    for source in files:
        if source.endswith((".cjs",".js")) and not source.startswith("vendor/"):
            subprocess.run(["node","--check","app/"+source],check=True)
    modules=Path('app/node_modules')
    if not modules.is_dir():raise SystemExit('Run npm ci --prefix app --omit=dev before building')
    for n in files:out.write('app/'+n,prefix+n)
    for f in modules.rglob('*'):
        if f.is_file():out.write(f,prefix+'node_modules/'+f.relative_to(modules).as_posix())
def windows():
    with runtime('win32-x64') as z,zipfile.ZipFile(b/f'Astra-Uni-{version}-Windows-x64.zip','w',zipfile.ZIP_DEFLATED) as out:
        for n in z.namelist():
            if not n.endswith('default_app.asar'):
                out.writestr('Astra-Uni/'+('Astra-Uni.exe' if n=='electron.exe' else n),z.read(n))
        add_app(out,'Astra-Uni/resources/app/')
        for doc in ['Guide.txt','LICENSE','THIRD_PARTY.md','README.md','README.zh-CN.md']:out.write(doc,'Astra-Uni/docs/'+doc if doc!='Guide.txt' else 'Astra-Uni/Guide.txt')
        out.writestr('Astra-Uni/resources/codex/codex.exe',binary('win32-x64'))
        for n in ['codex-LICENSE.txt','codex-NOTICE.txt']:out.write(n,'Astra-Uni/resources/codex/'+n)
def mac(arch):
 kind='darwin-'+arch
 dest=Path(f'dist/Astra-Uni-{version}-Mac-{arch}.zip')
 res='Astra-Uni.app/Contents/Resources/'
 with runtime(kind) as z,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as out:
    for f in z.infolist():
        name=f.filename
        if name.endswith('default_app.asar'):continue
        dat=z.read(f)
        if name=='Electron.app/Contents/Info.plist':
            d=plistlib.loads(dat)
            d.update(CFBundleDisplayName='Astra-Uni',CFBundleName='Astra-Uni',CFBundleIdentifier='local.astrauni.desktop',CFBundleShortVersionString=version,CFBundleVersion='1')
            dat=plistlib.dumps(d)
        if name=='Electron.app/Contents/Resources/electron.icns':dat=(Path('icon.icns')).read_bytes()
        f.filename=name.replace('Electron.app/','Astra-Uni.app/',1)
        out.writestr(f,dat)
    info=zipfile.ZipInfo(res+'codex/codex');info.create_system=3;info.external_attr=0o100755<<16
    out.writestr(info,binary(kind),zipfile.ZIP_DEFLATED)
    for f in [Path('codex-LICENSE.txt'),Path('codex-NOTICE.txt')]:out.write(f,res+'codex/'+f.name)
    add_app(out,res+'app/')
    for doc in ['Guide.txt','LICENSE','THIRD_PARTY.md']:out.write(doc,doc)
 with zipfile.ZipFile(dest) as z:
    assert not z.testzip()
    assert z.getinfo(res+'codex/codex').external_attr>>16 & stat.S_IXUSR
    assert z.getinfo('Astra-Uni.app/Contents/MacOS/Electron').external_attr>>16 & stat.S_IXUSR
    assert any(stat.S_ISLNK(f.external_attr>>16) for f in z.infolist())
 print(dest,dest.stat().st_size)

if __name__=='__main__':
    kind=sys.argv[1]
    if kind=='win32-x64':windows()
    elif kind in ('darwin-arm64','darwin-x64'):mac(kind.split('-')[1])
    else:raise SystemExit('Use win32-x64, darwin-arm64 or darwin-x64')
