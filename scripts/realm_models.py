"""Optional local mirror for WebLLM weights when cross-origin fetch fails."""
from pathlib import Path
import json, subprocess
from concurrent.futures import ThreadPoolExecutor

def download(model):
    root = Path(__file__).resolve().parents[1]/'browser_adventure/local_models'/model/'resolve/main'
    root.mkdir(exist_ok=True, parents=True)
    def fetch(file, size=None):
        if Path(file).name != file or file in ('','..'):
            raise ValueError(file)
        path = root/file
        if not path.exists() or size and path.stat().st_size != size:
            tmp = root/(file+'.part')
            subprocess.run(['curl','-fsSL','--retry','3',f'https://huggingface.co/mlc-ai/{model}/resolve/main/{file}','-o',tmp],check=True)
            if size and tmp.stat().st_size != size:
                raise ValueError(file)
            tmp.replace(path)
        return path
    config = json.loads(fetch('mlc-chat-config.json').read_text())
    records = json.loads(fetch('tensor-cache.json').read_text())['records']
    for name in config['tokenizer_files']:
        fetch(name)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda r: fetch(r['dataPath'],r['nbytes']), records))
    (root/'ready').write_text(model)
    print(model,flush=True)

if __name__ == '__main__':
    download('LFM3-1.7B-q8f16_1-MLC')
