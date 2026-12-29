import pathlib

def patch(path, pairs):
    p = pathlib.Path(path)
    t = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = t.count(old)
        print(path, 'matches', n, old[:50])
        if n != 1:
            raise SystemExit('pattern count != 1 in ' + path)
        t = t.replace(old, new)
    p.write_text(t, encoding='utf-8')
    print('patched', path)

patch('index.html', [(
    """src="/ch/'+f+'.png" alt=""",
    """src="/ch/'+f+'.png'+(f==="arryadia"?"?v=2":"")+'" alt="""),
])

patch('poster/index.html', [
    ('.mtv img[src$="dazn.png"],.mtv img[src$="arryadia.png"],.mtv img[src$="entv.png"]',
     '.mtv img[src$="dazn.png"],.mtv img[src*="arryadia.png"],.mtv img[src$="entv.png"]'),
    ('"arryadia":"/ch/arryadia.png"', '"arryadia":"/ch/arryadia.png?v=2"'),
])
