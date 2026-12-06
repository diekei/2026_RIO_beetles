import json, base64
d=open('rio_terms.json').read(); json.loads(d)
figs={k:'data:image/jpeg;base64,'+base64.b64encode(open(f'figs/{k}.jpg','rb').read()).decode() for k in ('fig3','figS1','figS2')}
html=open('app.html').read()
html=(html.replace('/*__DATA__*/','const RIO_DATA = '+d.replace('<','\\u003c')+';')
          .replace('/*__FIGS__*/','window.RIO_FIGS = '+json.dumps(figs)+';')
          .replace('/*__COUNTRIES__*/',open('countries.js').read())
          .replace('/*__CORE__*/',open('rio_core.js').read())
          .replace('/*__PLOTS__*/',open('plots.js').read()))
open('rio_classifier.html','w').write(html); print(round(len(html)/1024),'KB')
