"""Package explicitly selected project build assets alongside a BBTR recording."""
import argparse, json, pathlib, zipfile
p=argparse.ArgumentParser()
p.add_argument('recording',type=pathlib.Path)
p.add_argument('public_build',type=pathlib.Path)
p.add_argument('output',type=pathlib.Path)
for switch in ('styles','images','fonts','maps','html','wasm'):
    p.add_argument('--'+switch, action='store_true')
args=p.parse_args()
root=args.public_build.resolve(strict=True)
if not root.is_dir(): p.error('Select a public build folder')
extensions={'.js','.mjs'}
for k,v in dict(styles='.css',images='.png .jpg .jpeg .svg .ico .webp .avif .gif',fonts='.woff .woff2 .ttf .otf',maps='.map',html='.html .htm',wasm='.wasm').items():
    if getattr(args,k): extensions.update(v.split())
def selected(f):
    return f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(root) and not any(x.startswith('.') or x=='node_modules' for x in f.relative_to(root).parts) and f.suffix.lower() in extensions
with zipfile.ZipFile(args.recording) as z, zipfile.ZipFile(args.output,'x',zipfile.ZIP_DEFLATED) as out:
    assert 'session.json' in z.namelist()
    for entry in z.infolist():
        if '..' in entry.filename or entry.filename.startswith('/') or '\\' in entry.filename: raise ValueError('Invalid archive path')
        out.writestr(entry.filename,z.read(entry))
    inventory=[]
    for f in sorted(root.rglob('*')):
        if not selected(f):continue
        name='build/'+f.relative_to(root).as_posix()
        out.write(f,name)
        inventory.append({'path':name,'size':f.stat().st_size})
    out.writestr('build-inventory.json',json.dumps(inventory,indent=2))
print(len(inventory),'assets')
