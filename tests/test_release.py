"""One-source-of-truth contract: each new owned lesson is automatically a mirror candidate."""
from __future__ import annotations
import json
import os
import re
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.build_offline import CONFIG, SOURCES, derive_sources


def test():
    ids = [m['id'] for m in SOURCES]
    assert len(CONFIG['topics']) == len({t['id'] for t in CONFIG['topics']})  # unique home IDs
    assert len(ids) >= 16 and len(set(ids)) == len(ids), ids
    assert ids.count('taxonomy') == 1
    assert set(['bio-pk','digestion-simulator','nervous-3d','circulation-3d-new','ecology-mark-recapture']).issubset(ids)
    assert 'external-human-atlas' not in ids and 'external-bioscape' not in ids
    position={x['id']:i for i,x in enumerate(CONFIG['topics'])}
    assert position['bio-pk'] < position['external-human-atlas'] < position['external-bioscape']
    assert CONFIG['topics'][position['bio-pk']]['style'] == 'gray'
    tools=CONFIG['topics'][position['learning-tools']]['children']
    assert [t['name'] for t in tools]==['自學','思維導圖','數據做圖','統計','閃卡練習']
    assert tools[0]['url']=='https://pipipopo7410.github.io/by-yourself/' and 'by-yourself' in ids
    for tool in tools[1:]:
        assert tool.get('developing') is True and 'url' not in tool and tool['id'] not in ids
    nutrition=CONFIG['topics'][position['nutrition']]
    assert [x['name'] for x in nutrition['children']] == ['人體消化\n（2D 遊戲）', '人體消化\n（3D 旅程）', '酵素']
    assert [x['id'] for x in nutrition['children']]==['digestion-simulator','digestion-3d','enzyme']
    assert nutrition['children'][1]['url']=='https://pipipopo7410.github.io/Digestion-3D/'
    assert ids.count('digestion-3d')==1
    assert 'prepareDigestionLink(a,e.url)' in (ROOT/'app.js').read_text('utf8')
    digestion=next(x for x in nutrition['children'] if x['id']=='digestion-simulator')
    assert digestion['url']=='https://pipipopo7410.github.io/Digestion-Simulator/'
    # 合併首頁卡片時，不得繼續用舊的固定卡片數量阻止 GitHub Pages 部署。
    assert 'homeostasis' in position
    assert 'glucose' not in position and 'ammonia' not in position
    homeostasis=CONFIG['topics'][position['homeostasis']]
    assert homeostasis['name']=='恆定'
    home_by_id={x['id']:x for x in homeostasis['children']}
    assert home_by_id['glucose']['name']=='血糖'
    assert home_by_id['glucose']['url']=='https://pipipopo7410.github.io/Glucose-WordCards/'
    assert home_by_id['ammonia']['name']=='排氨\n（字卡）'
    assert home_by_id['ammonia']['url']=='https://pipipopo7410.github.io/Ammonia-WordCards/'
    assert home_by_id['nitrogen-waste-feynman']['name']=='排氨\n（系統整合）'
    assert home_by_id['nitrogen-waste-feynman']['url']=='https://pipipopo7410.github.io/NitrogenWaste-Feynman/'
    assert [x['id'] for x in homeostasis['children'][:4]]==['glucose','bean-co2','ammonia','nitrogen-waste-feynman']
    assert {'ammonia','nitrogen-waste-feynman'}.issubset(ids)
    css=(ROOT/'style.css').read_text('utf8')
    assert '.grid.children.homeostasis-grid{grid-template-columns:repeat(2,minmax(0,1fr))' in css
    assert '.grid.children.homeostasis-grid .tile-subtitle' in css
    assert "grid.classList.toggle('homeostasis-grid',current?.id==='homeostasis')" in (ROOT/'app.js').read_text('utf8')
    if any(x['id']=='bean-co2' for x in homeostasis['children']):
        bean=next(x for x in homeostasis['children'] if x['id']=='bean-co2')
        assert bean['name']=='課本\n綠豆呼吸實驗'
        assert bean['url']=='https://pipipopo7410.github.io/bean-CO2/'
        assert 'bean-co2' in ids
        assert 'white-space: pre-line' in (ROOT/'style.css').read_text('utf8')
    nervous=CONFIG['topics'][position['nervous-topic']]
    assert [x['name'] for x in nervous['children']]==['字卡','3D','小活動']
    assert [x['id'] for x in nervous['children'][2]['children']]==[
        'hearing-frequency','reaction-time','light-colors']
    ecology=CONFIG['topics'][position['ecology']]
    assert [x['name'] for x in ecology['children']]==['捉放法','生態世界']
    # Adding ONE MORE lesson must continue to pass CI, regardless of current count.
    data = json.loads(json.dumps(CONFIG))
    test_id = f'auto-test-lesson-{len(SOURCES)}'
    test_repo = f'Auto-Test-Lesson-{len(SOURCES)}'
    data['topics'].insert(-2, {'id': test_id, 'name': '未來新單元',
                                'url': 'https://pipipopo7410.github.io/'+test_repo+'/'})
    new_sources = derive_sources(data)
    assert len(new_sources) == len(SOURCES)+1 and new_sources[-1]['repo'] == test_repo, new_sources
    # Manually creating 4 links to the same repository does not create 4 mirrors.
    data['topics'].insert(-2, {'id':'extra-group','name':'另一個分類','children':[
      {'id':'extra-one','name':'測試','url':'https://pipipopo7410.github.io/Taxonomy-Key/',
       'entry':{'type':'taxonomy','stage':1}}]})
    assert len(derive_sources(data)) == len(SOURCES)+1
    data['topics'].insert(-2, {'id': 'private-hosted', 'name': '外部連結',
                         'url': 'https://others.example/lesson/', 'external': True})
    assert len(derive_sources(data)) == len(SOURCES)+1
    data['topics'].append({'id': test_id, 'name': '重複 ID',
                           'url':'https://pipipopo7410.github.io/Another/'})
    try:
        derive_sources(data)
    except ValueError as e:
        assert '重複' in str(e)
    else: raise AssertionError('Duplicate IDs must fail at build time')
    js = (ROOT/'app.js').read_text('utf8')
    html = (ROOT/'index.html').read_text('utf8')
    workflow=(ROOT/'.github/workflows/build-offline.yml').read_text('utf8')
    sw=(ROOT/'sw.js').read_text('utf8')
    assert 'const fallbackData=__GG_FALLBACK_CATALOG__;' in js
    assert "const PORTAL_BUILD_ID='__GG_BUILD_ID__';" in js
    assert "const PORTAL_VERSION='__GG_PORTAL_VERSION__';" in js
    assert "id==='portal-upgrade'" in js
    assert "if(e.id==='digestion-simulator')" in js
    assert "navigator.onLine && local" in js or "!navigator.onLine && local" in js
    assert 'setInterval(()=>checkPortalVersion' not in js
    assert html.index('id="update-check"') < html.index('class="offline-entry"')
    assert '更新入口網站' not in html
    assert 'gg-room-shell-' in sw and 'gg-module-v1-' in sw
    assert "'apps.json'" in workflow
    assert json.loads((ROOT/'scripts/sources.json').read_text('utf8'))['deprecated'] is True
    assert "sources.json').read_text" not in (ROOT/'scripts/build_offline.py').read_text('utf8')
    print(f"PASS: {len(CONFIG['topics'])} home cards, {len(SOURCES)} owned modules, auto-added next lesson, no duplicated offline list, gray PK, stable update UI")

if __name__=='__main__': test()
