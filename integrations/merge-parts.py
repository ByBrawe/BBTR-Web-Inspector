"""Reassemble BBTR parts locally into one ZIP64 without loading the entire session."""
import argparse, json, zipfile, tempfile, pathlib, shutil, sqlite3
def merge(folder,out):
    index=json.loads((folder/'index.json').read_text(encoding='utf8'))
    s=index['session']
    if out.exists():raise FileExistsError(out)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        path=pathlib.Path(tmp)
        with sqlite3.connect(path/'records.db') as db, zipfile.ZipFile(path/'merged.zip','x',zipfile.ZIP_DEFLATED,allowZip64=True) as z:
            db.execute('CREATE TABLE events(id INTEGER PRIMARY KEY, at REAL, body TEXT)')
            links=[]
            for i in range(1,index['parts']+1):
                file=folder/f'part-{i:05}.zip'
                with zipfile.ZipFile(file) as src:
                    meta=json.loads(src.read('session.json'))
                    if meta['id']!=s['id'] or meta['part']!=i:raise ValueError('Oturum veya parça uyuşmuyor')
                    rows=json.loads(src.read('events.json'))
                    if len(rows)!=meta['count']:raise ValueError('Olay sayısı farklı')
                    for row in rows:
                        if row['sessionId']!=s['id'] or not isinstance(row['id'],int):raise ValueError('Geçersiz olay')
                        db.execute('INSERT INTO events VALUES(?,?,?)',(row['id'],row['at'],json.dumps(row,ensure_ascii=False)))
                    name=f'parts/{i:05}/report.html'
                    z.writestr(name,src.read('report.html'))
                    for entry in src.namelist():
                        if entry.startswith('screenshots/') and entry[12:-4].isdigit() and entry.endswith('.png'):
                            z.writestr(f'parts/{i:05}/'+entry,src.read(entry))
                            z.writestr(entry,src.read(entry))
                    links.append(f'<li><a href="{name}">Bölüm {i} · {len(rows)} olay</a></li>')
            n=db.execute('SELECT COUNT(*) FROM events').fetchone()[0]
            if n!=index['events'] or n!=s['count']:raise ValueError('Eksik kayıt')
            z.writestr('session.json',json.dumps(s))
            z.writestr('report.html','<!DOCTYPE html><meta charset=utf-8><title>BBTR</title><h1>BBTR · '+str(n)+' olay</h1><ol>'+''.join(links)+'</ol>')
            with z.open('events.json','w',force_zip64=True) as dest:
                dest.write(b'[')
                for j,(row,) in enumerate(db.execute('SELECT body FROM events ORDER BY at,id')):
                    if j:dest.write(b',')
                    dest.write(row.encode())
                dest.write(b']')
        db.close()
        with zipfile.ZipFile(path/'merged.zip') as check:
            if check.testzip():raise ValueError('ZIP doğrulama hatası')
        with (path/'merged.zip').open('rb') as src,out.open('xb') as dst:shutil.copyfileobj(src,dst)
    return n
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=pathlib.Path)
    p.add_argument('out',type=pathlib.Path)
    a=p.parse_args()
    print(merge(a.folder,a.out),'olay')
