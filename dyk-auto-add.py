#!/usr/bin/env python3
"""Append verified stories to a NEW data file for the automated overnight runs.
Usage: python3 dyk-auto-add.py <batch.py> <dyk-data-auto-NNN.js>
The batch file defines S=[{topic,title,cats,len,location,date,hook,text,question,sources,notes}, ...]
IDs are assigned automatically: the next free id at or above dyk-0501 across EVERY dyk-data-*.js in this folder.
Run `node dyk-validate.js` afterwards; it must print no ERROR lines."""
import sys, os, re, json, glob, importlib.util, datetime
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('b', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
target = os.path.join(here, os.path.basename(sys.argv[2]))
ids = [int(x) for f in glob.glob(os.path.join(here, 'dyk-data-*.js')) for x in re.findall(r"dyk-(\d{4})", open(f, encoding='utf8').read())]
nxt = max([500] + ids) + 1
today = datetime.date.today().isoformat()
order = ['id','topic','title','cats','len','location','date','hook','text','extra','question','sources','verified','status','notes']
out = []
for i, d in enumerate(m.S):
    d = dict(d); d['id'] = 'dyk-%04d' % (nxt + i); d['verified'] = today; d['status'] = 'verified'
    assert d['text'].startswith(d['hook']), d['id'] + ': text must start with hook'
    out.append(json.dumps({k: d[k] for k in order if k in d}, indent=2, ensure_ascii=False))
if os.path.exists(target):
    s = open(target, encoding='utf8').read().rstrip(); assert s.endswith(']);')
    s = s[:-3].rstrip() + ',\n' + ',\n'.join(out) + '\n]);\n'
else:
    s = '/* Did You Know? - automated overnight batch. Every story was checked against two sources from two different organisations (see sources + notes). */\nDYK.add([\n' + ',\n'.join(out) + '\n]);\n'
open(target, 'w', encoding='utf8').write(s)
print('added', len(out), 'ids dyk-%04d..dyk-%04d' % (nxt, nxt + len(out) - 1), '->', os.path.basename(target))
